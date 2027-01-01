//! The Share window of Windows 10 and 11, opened for a window of a desktop app.

use std::path::Path;
use std::sync::Mutex;
use windows::core::{factory, AgileReference, Error, Interface, Ref, HSTRING};
use windows::ApplicationModel::DataTransfer::{DataRequestedEventArgs, DataTransferManager};
use windows::Foundation::TypedEventHandler;
use windows::Storage::{IStorageItem, StorageFile};
use windows::Win32::Foundation::HWND;
use windows::Win32::UI::Shell::IDataTransferManagerInterop;
use windows_collections::IIterable;

/// The file as Windows shares one, held so that another thread may take it. It waits for Windows, so it is not
/// for the thread the window lives on.
pub fn file(path: &Path) -> Result<AgileReference<StorageFile>, Error> {
    let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(path.as_os_str()))?.join()?;
    AgileReference::new(&file)
}

/// How the last time went that Windows asked for the file. None: it has not asked.
static GIVEN: Mutex<Option<Result<(), String>>> = Mutex::new(None);

/// For the self-test.
pub fn given() -> Option<Result<(), String>> {
    GIVEN.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

/// Shows the Share window over the app's own, with the file in it. For the thread the window lives on.
pub fn show(window: isize, file: AgileReference<StorageFile>, title: &str) -> Result<(), Error> {
    /// What the share before this one left listening: one share, one listener.
    static LISTENING: Mutex<Option<i64>> = Mutex::new(None);
    let window = HWND(window as *mut core::ffi::c_void);
    let windows: IDataTransferManagerInterop =
        factory::<DataTransferManager, IDataTransferManagerInterop>()?;
    let shares: DataTransferManager = unsafe { windows.GetForWindow(window)? };
    let mut listening = LISTENING.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(old) = listening.take() {
        let _ = shares.RemoveDataRequested(old);
    }
    let title = HSTRING::from(title);
    let asked = TypedEventHandler::<DataTransferManager, DataRequestedEventArgs>::new(
        move |_, asked: Ref<DataRequestedEventArgs>| {
            let Some(asked) = asked.as_ref() else {
                return Ok(());
            };
            let give = || {
                let data = asked.Request()?.Data()?;
                data.Properties()?.SetTitle(&title)?;
                let item: IStorageItem = file.resolve()?.cast()?;
                data.SetStorageItemsReadOnly(&IIterable::<IStorageItem>::from(vec![Some(item)]))
            };
            let given = give();
            *GIVEN.lock().unwrap_or_else(|e| e.into_inner()) =
                Some(given.as_ref().map_err(Error::message).map(|_| ()));
            given
        },
    );
    *listening = Some(shares.DataRequested(&asked)?);
    unsafe { windows.ShowShareUIForWindow(window) }
}
