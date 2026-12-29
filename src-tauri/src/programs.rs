//! The programs this app starts and waits for: the LaTeX engine, the AI apps. They end when it does. `kill_on_drop`
//! doesn't see to that, as nothing is dropped when an app ends.

use std::sync::Mutex;
use tokio::process::Child;

static RUNNING: Mutex<Vec<i32>> = Mutex::new(Vec::new());

/// Holds a program's place on the list, for as long as it is waited for.
pub struct Running(i32);

pub fn running(child: &Child) -> Running {
    let pid = child.id().map_or(0, |id| id as i32);
    RUNNING.lock().unwrap().push(pid);
    Running(pid)
}

impl Running {
    /// How much memory it takes up, in bytes.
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
}

impl Drop for Running {
    fn drop(&mut self) {
        RUNNING.lock().unwrap().retain(|pid| *pid != self.0);
    }
}

/// The app is about to end.
pub fn end_all() {
    for pid in RUNNING.lock().unwrap().drain(..).filter(|pid| *pid > 0) {
        unsafe { libc::kill(pid, libc::SIGKILL) };
    }
}

#[cfg(test)]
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
