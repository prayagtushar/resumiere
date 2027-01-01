//! The programs this app starts and waits for: the LaTeX engine, the AI apps. They end when it does. `kill_on_drop`
//! doesn't see to that, as nothing is dropped when an app ends.

use std::sync::Mutex;
use tokio::process::Child;

/// Windows opens a black window for every program that writes text, unless it is started with this.
#[cfg(windows)]
pub const NO_WINDOW: u32 = 0x0800_0000;

/// Started held still, so that it is inside its fence before it does a thing. See `hold` and `go`.
#[cfg(windows)]
pub const HELD_STILL: u32 = 0x0000_0004;

/// Lets a program that was started held still go on. False when Windows won't.
#[cfg(windows)]
pub fn go(child: &Child) -> bool {
    #[link(name = "ntdll")]
    extern "system" {
        fn NtResumeProcess(process: *mut core::ffi::c_void) -> i32;
    }
    child
        .raw_handle()
        .is_some_and(|process| unsafe { NtResumeProcess(process as _) } >= 0)
}

static RUNNING: Mutex<Vec<i32>> = Mutex::new(Vec::new());

/// What Windows holds a program to, for as long as this is kept: when it goes, the program ends.
#[cfg(windows)]
pub struct Held(windows_sys::Win32::Foundation::HANDLE);

// The handle is only closed, and that from any thread.
#[cfg(windows)]
unsafe impl Send for Held {}

#[cfg(windows)]
impl Drop for Held {
    fn drop(&mut self) {
        unsafe { windows_sys::Win32::Foundation::CloseHandle(self.0) };
    }
}

/// Holds a program to this much memory, and to this many programs running at once, itself among them: with one, it
/// starts no other. Windows ends it when it asks for more memory, and when the app is gone. None where Windows
/// doesn't allow that; the other limits still count.
#[cfg(windows)]
pub fn hold(child: &Child, memory: u64, programs: u32) -> Option<Held> {
    hold_process(child.raw_handle()? as _, memory, programs)
}

#[cfg(windows)]
impl Held {
    /// Ends all that is held, now.
    pub fn end(&self) {
        unsafe { windows_sys::Win32::System::JobObjects::TerminateJobObject(self.0, 1) };
    }
}

/// The same, for a program Windows was asked for directly.
#[cfg(windows)]
pub fn hold_process(
    process: windows_sys::Win32::Foundation::HANDLE,
    memory: u64,
    programs: u32,
) -> Option<Held> {
    use windows_sys::Win32::System::JobObjects as job;
    unsafe {
        let held = job::CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if held.is_null() {
            return None;
        }
        let held = Held(held);
        let mut limits: job::JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        limits.BasicLimitInformation.LimitFlags = job::JOB_OBJECT_LIMIT_PROCESS_MEMORY
            | job::JOB_OBJECT_LIMIT_ACTIVE_PROCESS
            | job::JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        limits.BasicLimitInformation.ActiveProcessLimit = programs;
        limits.ProcessMemoryLimit = memory as usize;
        let size = std::mem::size_of::<job::JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32;
        let set = job::SetInformationJobObject(
            held.0,
            job::JobObjectExtendedLimitInformation,
            std::ptr::from_ref(&limits).cast(),
            size,
        );
        if set == 0 || job::AssignProcessToJobObject(held.0, process) == 0 {
            return None;
        }
        Some(held)
    }
}

/// Holds a program's place on the list, for as long as it is waited for.
pub struct Running(i32);

pub fn running(child: &Child) -> Running {
    let pid = child.id().map_or(0, |id| id as i32);
    RUNNING.lock().unwrap().push(pid);
    Running(pid)
}

impl Running {
    /// How much memory it takes up, in bytes.
    #[cfg(mac)]
    pub fn memory(&self) -> u64 {
        let mut used: libc::rusage_info_v4 = unsafe { std::mem::zeroed() };
        let to = std::ptr::from_mut(&mut used).cast();
        let known = unsafe { libc::proc_pid_rusage(self.0, libc::RUSAGE_INFO_V4, to) } == 0;
        if known {
            used.ri_phys_footprint
        } else {
            0
        }
    }

    /// How much memory it takes up, in bytes. Not known here, so never too much.
    #[cfg(not(mac))]
    pub fn memory(&self) -> u64 {
        0
    }

    /// Ends it now, with all it has started: a program found through a script runs below that script.
    #[cfg(not(mac))]
    pub fn end(&self) {
        end(self.0);
    }
}

#[cfg(not(mac))]
fn end(pid: i32) {
    if pid <= 0 {
        return;
    }
    #[cfg(windows)]
    let mut kill = {
        use std::os::windows::process::CommandExt;
        let mut kill = std::process::Command::new("taskkill");
        kill.args(["/PID", &pid.to_string(), "/T", "/F"])
            .creation_flags(NO_WINDOW);
        kill
    };
    #[cfg(not(windows))]
    let mut kill = {
        let mut kill = std::process::Command::new("kill");
        kill.args(["-9", &pid.to_string()]);
        kill
    };
    let quiet = std::process::Stdio::null;
    // Waited for: the app may be gone a moment after this.
    let _ = kill.stdin(quiet()).stdout(quiet()).stderr(quiet()).status();
}

impl Drop for Running {
    fn drop(&mut self) {
        RUNNING.lock().unwrap().retain(|pid| *pid != self.0);
    }
}

/// The app is about to end.
pub fn end_all() {
    let all: Vec<i32> = RUNNING.lock().unwrap().drain(..).collect();
    for pid in all.into_iter().filter(|pid| *pid > 0) {
        #[cfg(mac)]
        unsafe {
            libc::kill(pid, libc::SIGKILL)
        };
        #[cfg(not(mac))]
        end(pid);
    }
}

#[cfg(all(test, mac))]
mod tests {
    use super::*;

    /// In a process of its own, as the other tests have programs running, too.
    #[tokio::test]
    async fn programs_end_with_the_app() {
        use std::os::unix::process::ExitStatusExt;
        if std::env::var_os("RB_TEST_END").is_none() {
            let out = std::process::Command::new(std::env::current_exe().unwrap())
                .arg("programs_end_with_the_app")
                .env("RB_TEST_END", "1")
                .output()
                .unwrap();
            assert!(out.status.success(), "{out:?}");
            return;
        }
        let mut sleep = tokio::process::Command::new("/bin/sleep")
            .arg("60")
            .spawn()
            .unwrap();
        let on_the_list = running(&sleep);
        assert!(on_the_list.memory() > 0);
        end_all();
        assert_eq!(sleep.wait().await.unwrap().signal(), Some(libc::SIGKILL));
    }
}
