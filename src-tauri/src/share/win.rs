//! The Share window of Windows 10 and 11, opened for a window of a desktop app.

use std::cell::Cell;
use std::path::Path;
use std::sync::Mutex;
use windows::core::{factory, AgileReference, Error, Interface, Ref, HSTRING};
use windows::ApplicationModel::DataTransfer::{DataRequestedEventArgs, DataTransferManager};
use windows::Foundation::TypedEventHandler;
use windows::Storage::{IStorageItem, StorageFile};
use windows::Win32::Foundation::HWND;
use windows::Win32::UI::Shell::IDataTransferManagerInterop;
use windows_collections::IIterable;

/// Wait for Windows to open the file on a worker thread and pass it safely to the window thread.
pub fn file(path: &Path) -> Result<AgileReference<StorageFile>, Error> {
    let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(path.as_os_str()))?.join()?;
    AgileReference::new(&file)
}

/// The self-test checks whether Windows asked for the current file and received it.
static GIVEN: Mutex<Option<Result<(), String>>> = Mutex::new(None);

/// For the self-test.
pub fn given() -> Option<Result<(), String>> {
    GIVEN.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

thread_local! {
    /// Only the window thread registers handlers, and each token belongs to its own manager.
    static LISTENING: Cell<Option<(DataTransferManager, i64)>> = const { Cell::new(None) };
}

/// Keep the token if removal fails so the next share can retry without adding a second handler.
fn stop_listening() -> Result<(), Error> {
    if let Some((manager, token)) = LISTENING.take() {
        if let Err(error) = manager.RemoveDataRequested(token) {
            LISTENING.set(Some((manager, token)));
            return Err(error);
        }
    }
    Ok(())
}

/// Hand Windows the resume's title and a read-only attachment.
fn give(
    asked: Ref<DataRequestedEventArgs>,
    title: &HSTRING,
    file: &AgileReference<StorageFile>,
) -> Result<(), Error> {
    let data = asked.ok()?.Request()?.Data()?;
    data.Properties()?.SetTitle(title)?;
    let item: IStorageItem = file.resolve()?.cast()?;
    data.SetStorageItemsReadOnly(&IIterable::<IStorageItem>::from(vec![Some(item)]))
}

/// Show the Share window on the thread that owns the main window.
pub fn show(
    window: HWND,
    file: AgileReference<StorageFile>,
    title: &str,
    fallback: impl Fn() + Send + 'static,
) -> Result<(), Error> {
    *GIVEN.lock().unwrap_or_else(|e| e.into_inner()) = None;
    stop_listening()?;
    let windows: IDataTransferManagerInterop =
        factory::<DataTransferManager, IDataTransferManagerInterop>()?;
    let shares: DataTransferManager = unsafe { windows.GetForWindow(window)? };
    let title = HSTRING::from(title);
    let asked =
        TypedEventHandler::<DataTransferManager, DataRequestedEventArgs>::new(move |_, asked| {
            let given = give(asked, &title, &file);
            *GIVEN.lock().unwrap_or_else(|e| e.into_inner()) =
                Some(given.as_ref().map_err(Error::message).map(|_| ()));
            if given.is_err() {
                fallback();
            }
            given
        });
    let token = shares.DataRequested(&asked)?;
    LISTENING.set(Some((shares, token)));
    if let Err(error) = unsafe { windows.ShowShareUIForWindow(window) } {
        stop_listening()?;
        return Err(error);
    }
    Ok(())
}
