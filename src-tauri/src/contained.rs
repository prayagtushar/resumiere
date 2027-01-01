//! A program kept in an app container of Windows, which is what Windows has for a sandbox: it reads and writes only
//! the folders it is let at, and starts no other program. It may use the internet. What it says comes back
//! through pipes.

use crate::programs::{hold_process, Held};
use std::collections::{BTreeMap, HashSet};
use std::ffi::OsStr;
use std::fs::File;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::io::FromRawHandle;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::ptr::{null, null_mut};
use std::sync::Mutex;
use windows_sys::Win32::Foundation::{
    CloseHandle, LocalFree, SetHandleInformation, HANDLE, HANDLE_FLAG_INHERIT,
};
use windows_sys::Win32::Security::Authorization::ConvertSidToStringSidW;
use windows_sys::Win32::Security::Isolation::{
    CreateAppContainerProfile, DeriveAppContainerSidFromAppContainerName,
};
use windows_sys::Win32::Security::{
    CreateWellKnownSid, FreeSid, WinCapabilityInternetClientSid, PSID, SECURITY_ATTRIBUTES,
    SECURITY_CAPABILITIES, SID_AND_ATTRIBUTES,
};
use windows_sys::Win32::System::Pipes::CreatePipe;
use windows_sys::Win32::System::Threading as th;

/// What to start, and what it is let at.
pub struct Spec {
    /// The container's name: one for each kind of program, so that one can't get at what another was let at.
    pub name: &'static str,
    pub exe: PathBuf,
    pub args: Vec<String>,
    pub cwd: PathBuf,
    /// On top of what this app has, or in its place.
    pub env: Vec<(String, String)>,
    /// Folders and files it may read and run.
    pub read: Vec<PathBuf>,
    /// Folders and files it may also change.
    pub write: Vec<PathBuf>,
    pub memory: u64,
}

pub struct Started {
    pub process: Process,
    pub stdin: File,
    pub stdout: File,
    pub stderr: File,
}

/// The running program. It ends when this goes.
pub struct Process {
    process: HANDLE,
    held: Held,
}

// Handles of Windows, which any thread may wait on and close.
unsafe impl Send for Process {}
unsafe impl Sync for Process {}

impl Process {
    /// Waits until it has ended. True when it ended well.
    pub fn wait(&self) -> bool {
        let mut code = 1;
        unsafe {
            th::WaitForSingleObject(self.process, th::INFINITE);
            th::GetExitCodeProcess(self.process, &mut code);
        }
        code == 0
    }

    pub fn end(&self) {
        self.held.end();
    }
}

impl Drop for Process {
    fn drop(&mut self) {
        self.held.end();
        unsafe { CloseHandle(self.process) };
    }
}

struct Sid(PSID);

impl Drop for Sid {
    fn drop(&mut self) {
        unsafe { FreeSid(self.0) };
    }
}

fn wide(text: impl AsRef<OsStr>) -> Vec<u16> {
    text.as_ref().encode_wide().chain([0]).collect()
}

/// The container of this name, made the first time.
fn container(name: &str) -> Result<Sid, String> {
    let name = wide(name);
    let mut sid: PSID = null_mut();
    unsafe {
        let (n, none) = (name.as_ptr(), null());
        if CreateAppContainerProfile(n, n, n, none, 0, &mut sid) < 0 {
            let found = DeriveAppContainerSidFromAppContainerName(n, &mut sid);
            if found < 0 || sid.is_null() {
                return Err(format!("no app container ({found:#x})"));
            }
        }
    }
    Ok(Sid(sid))
}

/// As `icacls` takes it.
fn written(sid: &Sid) -> Option<String> {
    let mut text: *mut u16 = null_mut();
    unsafe {
        if ConvertSidToStringSidW(sid.0, &mut text) == 0 || text.is_null() {
            return None;
        }
        let len = (0..).take_while(|i| *text.add(*i) != 0).count();
        let said = String::from_utf16_lossy(std::slice::from_raw_parts(text, len));
        LocalFree(text.cast());
        Some(said)
    }
}

/// Lets the container at a folder, with all that is in it, or at one file. Once for each: Windows keeps it.
fn allow(sid: &str, path: &Path, write: bool) -> bool {
    static DONE: Mutex<Option<HashSet<(String, PathBuf, bool)>>> = Mutex::new(None);
    let key = (sid.to_string(), path.to_path_buf(), write);
    if DONE.lock().unwrap().get_or_insert_default().contains(&key) {
        return true;
    }
    let rights = if write { "M" } else { "RX" };
    let grant = if path.is_dir() {
        format!("*{sid}:(OI)(CI)({rights})")
    } else {
        format!("*{sid}:({rights})")
    };
    let windows = std::env::var_os("SystemRoot").unwrap_or_else(|| "C:\\Windows".into());
    let quiet = std::process::Stdio::null;
    let done = std::process::Command::new(Path::new(&windows).join("System32\\icacls.exe"))
        .arg(path)
        .args(["/grant", &grant, "/Q"])
        .creation_flags(crate::programs::NO_WINDOW)
        .stdin(quiet())
        .stdout(quiet())
        .stderr(quiet())
        .status()
        .is_ok_and(|s| s.success());
    if done {
        DONE.lock().unwrap().get_or_insert_default().insert(key);
    }
    done
}

/// One word of a command line, as the programs of Windows take a line apart.
fn word(arg: &str, line: &mut String) {
    if !arg.is_empty() && !arg.contains([' ', '\t', '"', '\n']) {
        line.push_str(arg);
        return;
    }
    line.push('"');
    let mut slashes = 0;
    for c in arg.chars() {
        match c {
            '\\' => slashes += 1,
            '"' => {
                line.extend(std::iter::repeat_n('\\', slashes * 2 + 1));
                line.push('"');
                slashes = 0;
            }
            c => {
                line.extend(std::iter::repeat_n('\\', slashes));
                line.push(c);
                slashes = 0;
            }
        }
    }
    line.extend(std::iter::repeat_n('\\', slashes * 2));
    line.push('"');
}

/// A pipe, with the end that is ours and the end the program gets.
fn pipe(they_read: bool) -> Option<(HANDLE, HANDLE)> {
    let passed_on = SECURITY_ATTRIBUTES {
        nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
        lpSecurityDescriptor: null_mut(),
        bInheritHandle: 1,
    };
    let (mut read, mut write): (HANDLE, HANDLE) = (null_mut(), null_mut());
    unsafe {
        if CreatePipe(&mut read, &mut write, &passed_on, 0) == 0 {
            return None;
        }
        let (ours, theirs) = if they_read {
            (write, read)
        } else {
            (read, write)
        };
        SetHandleInformation(ours, HANDLE_FLAG_INHERIT, 0);
        Some((ours, theirs))
    }
}

/// Starts it. It waits on Windows for a moment, so it is for a thread that may.
pub fn start(spec: Spec) -> Result<Started, String> {
    let sid = container(spec.name)?;
    let named = written(&sid).ok_or("the app container has no name")?;
    for (paths, write) in [(&spec.read, false), (&spec.write, true)] {
        for path in paths {
            if !allow(&named, path, write) {
                return Err(format!("Windows wouldn't open {} to it", path.display()));
            }
        }
    }
    let mut line = String::new();
    word(&spec.exe.to_string_lossy(), &mut line);
    for arg in &spec.args {
        line.push(' ');
        word(arg, &mut line);
    }
    let mut line = wide(line);
    // Windows wants the names in order, whatever their case.
    let mut env: BTreeMap<String, (String, String)> = std::env::vars()
        .map(|(k, v)| (k.to_uppercase(), (k, v)))
        .collect();
    for (k, v) in spec.env {
        env.insert(k.to_uppercase(), (k, v));
    }
    let mut block: Vec<u16> = Vec::new();
    for (k, v) in env.values().filter(|(k, _)| !k.is_empty()) {
        block.extend(OsStr::new(&format!("{k}={v}")).encode_wide().chain([0]));
    }
    block.push(0);
    let (exe, cwd) = (wide(&spec.exe), wide(&spec.cwd));

    let pipes = (pipe(true), pipe(false), pipe(false));
    let (Some((stdin, their_in)), Some((stdout, their_out)), Some((stderr, their_err))) = pipes
    else {
        return Err("no pipes".into());
    };
    // Ours are closed whatever happens from here on.
    let (stdin, stdout, stderr) = unsafe {
        (
            File::from_raw_handle(stdin.cast()),
            File::from_raw_handle(stdout.cast()),
            File::from_raw_handle(stderr.cast()),
        )
    };
    let theirs = [their_in, their_out, their_err];
    let close_theirs = || {
        for h in theirs {
            unsafe { CloseHandle(h) };
        }
    };

    let mut net = [0u8; 68];
    let mut net_len = net.len() as u32;
    let mut size = 0usize;
    let mut made: th::PROCESS_INFORMATION = unsafe { std::mem::zeroed() };
    let started = unsafe {
        let net_sid: PSID = net.as_mut_ptr().cast();
        if CreateWellKnownSid(
            WinCapabilityInternetClientSid,
            null_mut(),
            net_sid,
            &mut net_len,
        ) == 0
        {
            close_theirs();
            return Err("no way to the internet for it".into());
        }
        // SE_GROUP_ENABLED
        let mut may = [SID_AND_ATTRIBUTES {
            Sid: net_sid,
            Attributes: 4,
        }];
        let fence = SECURITY_CAPABILITIES {
            AppContainerSid: sid.0,
            Capabilities: may.as_mut_ptr(),
            CapabilityCount: 1,
            Reserved: 0,
        };
        th::InitializeProcThreadAttributeList(null_mut(), 2, 0, &mut size);
        let mut list = vec![0u8; size];
        let list: th::LPPROC_THREAD_ATTRIBUTE_LIST = list.as_mut_ptr().cast();
        let set = th::InitializeProcThreadAttributeList(list, 2, 0, &mut size) != 0
            && th::UpdateProcThreadAttribute(
                list,
                0,
                th::PROC_THREAD_ATTRIBUTE_SECURITY_CAPABILITIES as usize,
                std::ptr::from_ref(&fence).cast(),
                std::mem::size_of::<SECURITY_CAPABILITIES>(),
                null_mut(),
                null(),
            ) != 0
            // Only the three pipes go over to it, and nothing else this app has open.
            && th::UpdateProcThreadAttribute(
                list,
                0,
                th::PROC_THREAD_ATTRIBUTE_HANDLE_LIST as usize,
                theirs.as_ptr().cast(),
                std::mem::size_of_val(&theirs),
                null_mut(),
                null(),
            ) != 0;
        if !set {
            close_theirs();
            return Err("Windows wouldn't set up the app container".into());
        }
        let mut how: th::STARTUPINFOEXW = std::mem::zeroed();
        how.StartupInfo.cb = std::mem::size_of::<th::STARTUPINFOEXW>() as u32;
        how.StartupInfo.dwFlags = th::STARTF_USESTDHANDLES;
        how.StartupInfo.hStdInput = their_in;
        how.StartupInfo.hStdOutput = their_out;
        how.StartupInfo.hStdError = their_err;
        how.lpAttributeList = list;
        // Held still until it is in its job, which keeps it from starting other programs.
        let flags = th::EXTENDED_STARTUPINFO_PRESENT
            | th::CREATE_UNICODE_ENVIRONMENT
            | th::CREATE_SUSPENDED
            | th::CREATE_NO_WINDOW;
        let started = th::CreateProcessW(
            exe.as_ptr(),
            line.as_mut_ptr(),
            null(),
            null(),
            1,
            flags,
            block.as_ptr().cast(),
            cwd.as_ptr(),
            &how.StartupInfo,
            &mut made,
        ) != 0;
        let why = std::io::Error::last_os_error();
        th::DeleteProcThreadAttributeList(list);
        close_theirs();
        if !started {
            return Err(format!("Couldn't start {}: {why}", spec.exe.display()));
        }
        started
    };
    debug_assert!(started);
    let Some(held) = hold_process(made.hProcess, spec.memory, 1) else {
        unsafe {
            th::TerminateProcess(made.hProcess, 1);
            CloseHandle(made.hThread);
            CloseHandle(made.hProcess);
        }
        return Err("Windows wouldn't keep it from starting other programs".into());
    };
    unsafe {
        th::ResumeThread(made.hThread);
        CloseHandle(made.hThread);
    }
    Ok(Started {
        process: Process {
            process: made.hProcess,
            held,
        },
        stdin,
        stdout,
        stderr,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn words_are_quoted_as_windows_reads_them() {
        let mut line = String::new();
        for arg in ["plain", "two words", "", r#"say "hi""#, r"ends\", r"a b\"] {
            word(arg, &mut line);
            line.push(' ');
        }
        assert_eq!(line, r#"plain "two words" "" "say \"hi\"" ends\ "a b\\" "#);
    }
}
