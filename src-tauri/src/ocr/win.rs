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
use windows::Media::Ocr::OcrEngine;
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
        let mut words = Vec::new();
        for word in line.Words()? {
            let r = word.BoundingRect()?;
            let (x, y) = (r.X as f64, r.Y as f64);
            words.push(Word {
                text: word.Text()?.to_string(),
                left: x,
                top: y,
                right: x + r.Width as f64,
                bottom: y + r.Height as f64,
            });
        }
        out.extend(
            columns(words)
                .iter()
                .filter_map(|part| seen(part, w.max(1.0), h.max(1.0))),
        );
    }
    Ok(out)
}

/// A word and the box around it, in dots of the picture.
pub(super) struct Word {
    pub text: String,
    pub left: f64,
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
}

/// Windows takes all that stands on one height for one line, a sidebar and the text beside it too, or a job and
/// its years at the far right. The Mac gives each its own line, and what reads the lines counts on that: so a line
/// is cut wherever the gap between two words is wider than a line and a half is tall.
pub(super) fn columns(words: Vec<Word>) -> Vec<Vec<Word>> {
    let tall = words.iter().map(|w| w.bottom - w.top).fold(0.0, f64::max);
    let mut out: Vec<Vec<Word>> = Vec::new();
    for word in words {
        match out.last_mut() {
            Some(part)
                if part
                    .last()
                    .is_some_and(|b| word.left - b.right <= tall * 1.5) =>
            {
                part.push(word)
            }
            _ => out.push(vec![word]),
        }
    }
    out
}

/// A line as the Mac's reader gives it: the middle of both its ends and its height, as parts of the picture.
pub(super) fn seen(words: &[Word], w: f64, h: f64) -> Option<Seen> {
    let text = words
        .iter()
        .map(|w| w.text.as_str())
        .collect::<Vec<_>>()
        .join(" ");
    if text.trim().is_empty() {
        return None;
    }
    let least = |of: fn(&Word) -> f64| words.iter().map(of).fold(f64::MAX, f64::min);
    let most = |of: fn(&Word) -> f64| words.iter().map(of).fold(f64::MIN, f64::max);
    let (left, top, right, bottom) = (
        least(|b| b.left),
        least(|b| b.top),
        most(|b| b.right),
        most(|b| b.bottom),
    );
    let middle = (top + bottom) / 2.0 / h;
    // Behind a bullet, the first word with a letter in it is where the words start.
    let lettered = |w: &&Word| w.text.chars().any(char::is_alphanumeric);
    let start = after_bullet(&text)
        .and_then(|_| words.iter().skip(1).find(lettered))
        .map(|b| b.left / w);
    Some(Seen {
        text,
        x1: left / w,
        y1: middle,
        x2: right / w,
        y2: middle,
        h: (bottom - top) / h,
        words: start,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn word(text: &str, left: f64, right: f64) -> Word {
        Word {
            text: text.into(),
            left,
            top: 100.0,
            right,
            bottom: 120.0,
        }
    }

    #[test]
    fn a_line_across_two_columns_is_two_lines() {
        let line = vec![
            word("Skills", 40.0, 110.0),
            word("•", 300.0, 310.0),
            word("Led", 325.0, 360.0),
            word("a", 368.0, 378.0),
            word("team", 386.0, 440.0),
            word("2019", 900.0, 950.0),
        ];
        let parts = columns(line);
        let texts: Vec<String> = parts
            .iter()
            .filter_map(|p| seen(p, 1000.0, 1000.0))
            .map(|s| s.text)
            .collect();
        assert_eq!(texts, ["Skills", "• Led a team", "2019"]);
        let bullet = seen(&parts[1], 1000.0, 1000.0).unwrap();
        assert_eq!((bullet.x1, bullet.words), (0.3, Some(0.325)));
    }
}
