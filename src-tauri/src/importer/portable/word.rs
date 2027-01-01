use super::{windows_letter, Cow, Cursor, Read, MAX_PART_BYTES, MAX_TEXT};

/// Reads a little-endian number at a byte offset in a Word stream.
fn number(bytes: &[u8], offset: usize) -> Option<u32> {
    Some(u32::from_le_bytes(
        bytes.get(offset..)?.get(..4)?.try_into().ok()?,
    ))
}

/// Bounds the extra sectors listing allocation tables and handles textutil's empty MiniFAT.
fn compound(bytes: &[u8]) -> Option<Cow<'_, [u8]>> {
    const END: u32 = 0xffff_fffe;
    if bytes.len() as u64 > MAX_PART_BYTES {
        return None;
    }
    let size = match number(bytes, 0x1e)? & 0xffff {
        9 => 512,
        12 => 4096,
        _ => return None,
    };
    let sector = |index: u32| {
        let start = (index as usize).checked_mul(size)?;
        bytes.get(size..)?.get(start..)?.get(..size)
    };
    // At 20 MB, even 512-byte sectors need only two extra lists beyond the header.
    // Follow their actual links since a forged count could hide repeated FAT sectors.
    let mut next = number(bytes, 0x44)?;
    for _ in 0..2 {
        if next >= END {
            break;
        }
        next = number(sector(next)?, size - 4)?;
    }
    if next < END {
        return None;
    }
    // textutil writes zeros for every unused mini sector, which reads as a chain of loops.
    if number(bytes, 0x40)? == 1 && sector(number(bytes, 0x3c)?)?.iter().all(|&b| b == 0) {
        let mut copy = bytes.to_vec();
        copy.get_mut(0x3c..0x40)?
            .copy_from_slice(&END.to_le_bytes());
        copy.get_mut(0x40..0x44)?.fill(0);
        return Some(copy.into());
    }
    Some(bytes.into())
}

/// Finds the main story and its piece table in a Word 97–2003 compound file.
pub(super) fn text(bytes: &[u8]) -> Option<String> {
    let contents = compound(bytes)?;
    let mut file = cfb::CompoundFile::open(Cursor::new(contents.as_ref())).ok()?;
    let mut stream = |name: &str| {
        let mut part = file.open_stream(name).ok()?;
        if part.len() > bytes.len() as u64 {
            return None;
        }
        let mut data = vec![0; part.len() as usize];
        part.read_exact(&mut data).ok()?;
        Some(data)
    };
    let word = stream("WordDocument")?;
    let flags = number(&word, 0x0a)?;
    if !word.starts_with(b"\xec\xa5") || flags & 0x0100 != 0 {
        return None;
    }
    let count = number(&word, 0x4c)? as usize;
    if count == 0 || count > MAX_TEXT {
        return None;
    }
    let table = stream(if flags & 0x0200 == 0 {
        "0Table"
    } else {
        "1Table"
    })?;
    let start = number(&word, 0x01a2)? as usize;
    let len = number(&word, 0x01a6)? as usize;
    let clx = table.get(start..)?.get(..len)?;
    let units = pieces(&word, clx, count)?;
    visible(&units)
}

/// Skips the formatting records before the table of character positions and file offsets.
fn piece_table(mut clx: &[u8]) -> Option<&[u8]> {
    while let Some(rest) = clx.strip_prefix(&[1]) {
        let len = u16::from_le_bytes(rest.get(..2)?.try_into().ok()?) as usize;
        clx = rest.get(2 + len..)?;
    }
    let rest = clx.strip_prefix(&[2])?;
    let len = number(rest, 0)? as usize;
    let table = rest.get(4..)?;
    (table.len() == len && len % 12 == 4).then_some(table)
}

/// Joins the pieces up to the end of the body, before any notes or headers.
fn pieces(word: &[u8], clx: &[u8], count: usize) -> Option<Vec<u16>> {
    let table = piece_table(clx)?;
    // For n pieces there are n + 1 positions, then n eight-byte descriptors.
    let descriptors = table.get((table.len() / 12 + 1) * 4..)?;
    let mut units = Vec::new();
    if number(table, 0)? != 0 {
        return None;
    }
    for (i, piece) in descriptors.chunks_exact(8).enumerate() {
        let end = number(table, (i + 1) * 4)? as usize;
        if end > i32::MAX as usize {
            return None;
        }
        let end = end.min(count);
        let n = end.checked_sub(units.len())?;
        let fc = number(piece, 2)?;
        if n == 0 || fc & 0x8000_0000 != 0 {
            return None;
        }
        if fc & 0x4000_0000 != 0 {
            let start = ((fc & 0x3fff_ffff) / 2) as usize;
            let data = word.get(start..)?.get(..n)?;
            units.extend(data.iter().map(|&b| windows_letter(b) as u16));
        } else {
            let data = word.get(fc as usize..)?.get(..2 * n)?;
            units.extend(
                data.chunks_exact(2)
                    .map(|p| u16::from_le_bytes([p[0], p[1]])),
            );
        }
        if units.len() == count {
            return Some(units);
        }
    }
    None
}

/// Keeps field results while hiding instructions, including those of nested fields.
fn visible(units: &[u16]) -> Option<String> {
    let mut text = String::new();
    let mut fields = Vec::new();
    let mut hidden = false;
    for ch in char::decode_utf16(units.iter().copied()) {
        match ch.ok()? {
            '\x13' => {
                fields.push(hidden);
                hidden = true;
            }
            '\x14' => hidden = *fields.last()?,
            '\x15' => hidden = fields.pop()?,
            _ if hidden => {}
            '\r' | '\x0b' | '\x0c' => text.push('\n'),
            // The mark that ends a cell also ends a row: there it follows another.
            '\x07' if text.ends_with('\t') => {
                text.pop();
                text.push('\n');
            }
            '\x07' | '\t' => text.push('\t'),
            // A hyphen that keeps its words on one line. The one that shows only at a line's end is 0x1f, and goes.
            '\x1e' => text.push('\u{2011}'),
            c if !c.is_control() => text.push(c),
            _ => {}
        }
        if text.len() > MAX_TEXT {
            return None;
        }
    }
    fields.is_empty().then_some(text)
}

#[cfg(test)]
mod tests {
    use super::visible;

    /// A table comes out a row to a line, and the paragraph after it on its own.
    #[test]
    fn a_table_is_read_row_by_row() {
        let told = "2019\u{7}Charge Nurse\u{7}\u{7}2016\u{7}Staff Nurse\u{7}\u{7}\rLed a team\rNon\u{1e}stop, co\u{1f}operate\r";
        let units: Vec<u16> = told.encode_utf16().collect();
        assert_eq!(
            visible(&units).unwrap(),
            "2019\tCharge Nurse\n2016\tStaff Nurse\n\nLed a team\nNon\u{2011}stop, cooperate\n"
        );
    }
}
