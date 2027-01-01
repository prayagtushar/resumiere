//! The text recognition that comes with Windows 10 and 11 (Windows.Media.Ocr), and its PDF reader for the pages
//! of a scan.

use super::{after_bullet, Seen};
use windows::core::{Error, HSTRING};
use windows::Data::Pdf::{PdfDocument, PdfPageRenderOptions};
use windows::Globalization::Language;
use windows::Graphics::Imaging::{
    BitmapAlphaMode, BitmapDecoder, BitmapPixelFormat, BitmapTransform, ColorManagementMode,
    ExifOrientationMode, SoftwareBitmap,
};
use windows::Media::Ocr::{OcrEngine, OcrLine};
use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};

const NO_READER: &str = "Windows has no text recognition for English. Add English under Settings → Time & language → Language & region, then try again.";

fn why(e: Error) -> String {
    format!("That picture couldn’t be read: {}", e.message())
}

pub fn read(file: &[u8], page: Option<usize>) -> Result<Vec<Seen>, String> {
    let picture = held(file).map_err(why)?;
    let picture = match page {
        Some(n) => draw(&picture, n).map_err(|_| "Windows couldn’t draw that PDF.")?,
        None => picture,
    };
    let engine = engine().ok_or(NO_READER)?;
    let bitmap = bitmap(&picture).map_err(why)?;
    look(&engine, &bitmap).map_err(why)
}

/// The bytes as Windows wants to be handed a file.
fn held(file: &[u8]) -> Result<InMemoryRandomAccessStream, Error> {
    let stream = InMemoryRandomAccessStream::new()?;
    let writer = DataWriter::CreateDataWriter(&stream)?;
    writer.WriteBytes(file)?;
    writer.StoreAsync()?.join()?;
    writer.FlushAsync()?.join()?;
    writer.DetachStream()?;
    stream.Seek(0)?;
    Ok(stream)
}

/// A page of a PDF as a picture, fine enough to read small print.
fn draw(pdf: &InMemoryRandomAccessStream, n: usize) -> Result<InMemoryRandomAccessStream, Error> {
    let doc = PdfDocument::LoadFromStreamAsync(pdf)?.join()?;
    let page = doc.GetPage(n as u32)?;
    let out = InMemoryRandomAccessStream::new()?;
    let how = PdfPageRenderOptions::new()?;
    how.SetDestinationWidth(1700)?;
    page.RenderWithOptionsToStreamAsync(&out, &how)?.join()?;
    out.Seek(0)?;
    Ok(out)
}

/// English where Windows has it: a resume in this app is in English. Else whatever Windows reads.
fn engine() -> Option<OcrEngine> {
    let english = Language::CreateLanguage(&HSTRING::from("en-US")).ok();
    english
        .filter(|l| OcrEngine::IsLanguageSupported(l).unwrap_or(false))
        .and_then(|l| OcrEngine::TryCreateFromLanguage(&l).ok())
        .or_else(|| OcrEngine::TryCreateFromUserProfileLanguages().ok())
}

/// The picture the right way up, and no larger than the reader takes.
fn bitmap(picture: &InMemoryRandomAccessStream) -> Result<SoftwareBitmap, Error> {
    let decoder = BitmapDecoder::CreateAsync(picture)?.join()?;
    let (w, h) = (decoder.PixelWidth()?, decoder.PixelHeight()?);
    let most = OcrEngine::MaxImageDimension()?.max(1);
    let scale = (most as f64 / w.max(h).max(1) as f64).min(1.0);
    let change = BitmapTransform::new()?;
    change.SetScaledWidth(((w as f64 * scale) as u32).max(1))?;
    change.SetScaledHeight(((h as f64 * scale) as u32).max(1))?;
    decoder
        .GetSoftwareBitmapTransformedAsync(
            BitmapPixelFormat::Bgra8,
            BitmapAlphaMode::Premultiplied,
            &change,
            ExifOrientationMode::RespectExifOrientation,
            ColorManagementMode::DoNotColorManage,
        )?
        .join()
}

fn look(engine: &OcrEngine, bitmap: &SoftwareBitmap) -> Result<Vec<Seen>, Error> {
    let (w, h) = (bitmap.PixelWidth()? as f64, bitmap.PixelHeight()? as f64);
    let found = engine.RecognizeAsync(bitmap)?.join()?;
    let mut out = Vec::new();
    for line in found.Lines()? {
        if let Some(seen) = seen(&line, w.max(1.0), h.max(1.0))? {
            out.push(seen);
        }
    }
    Ok(out)
}

/// A line as the Mac's reader gives it: the middle of both its ends and its height, as parts of the picture.
fn seen(line: &OcrLine, w: f64, h: f64) -> Result<Option<Seen>, Error> {
    let text = line.Text()?.to_string();
    // Left, top, right, bottom, and whether it has a letter or digit in it.
    let mut boxes = Vec::new();
    for word in line.Words()? {
        let r = word.BoundingRect()?;
        let (x, y) = (r.X as f64, r.Y as f64);
        let lettered = word.Text()?.to_string().chars().any(char::is_alphanumeric);
        boxes.push((x, y, x + r.Width as f64, y + r.Height as f64, lettered));
    }
    if boxes.is_empty() || text.trim().is_empty() {
        return Ok(None);
    }
    let least = |of: fn(&(f64, f64, f64, f64, bool)) -> f64| boxes.iter().map(of).fold(f64::MAX, f64::min);
    let most = |of: fn(&(f64, f64, f64, f64, bool)) -> f64| boxes.iter().map(of).fold(f64::MIN, f64::max);
    let (left, top, right, bottom) = (least(|b| b.0), least(|b| b.1), most(|b| b.2), most(|b| b.3));
    let middle = (top + bottom) / 2.0 / h;
    // Behind a bullet, the first word with a letter in it is where the words start.
    let words = after_bullet(&text)
        .and_then(|_| boxes.iter().skip(1).find(|b| b.4))
        .map(|b| b.0 / w);
    Ok(Some(Seen {
        text,
        x1: left / w,
        y1: middle,
        x2: right / w,
        y2: middle,
        h: (bottom - top) / h,
        words,
    }))
}
