//! C-ABI exports around the CLI's renderer, for use from JavaScript.
//!
//! The renderer source is `src/renderer.rs` at the repository root, included
//! verbatim so the extension and the CLI can never drift apart.
//!
//! JS contract:
//!   let p = md_alloc(n); write n UTF-8 bytes at p;
//!   let r = md_render(p, n, dark);   // r = (out_ptr << 32) | out_len, as u64
//!   read out_len bytes at out_ptr as UTF-8 HTML; md_free(out_ptr, out_len);
//!   md_free(p, n);

#[path = "../../../src/renderer.rs"]
#[allow(dead_code)]
mod renderer;

use renderer::Theme;

fn into_raw_slice(bytes: Box<[u8]>) -> (u32, u32) {
    let len = bytes.len() as u32;
    let ptr = Box::into_raw(bytes) as *mut u8 as u32;
    (ptr, len)
}

#[no_mangle]
pub extern "C" fn md_alloc(len: u32) -> u32 {
    let buf = vec![0u8; len as usize].into_boxed_slice();
    into_raw_slice(buf).0
}

/// # Safety
/// `ptr`/`len` must come from `md_alloc` or `md_render` and not be freed yet.
#[no_mangle]
pub unsafe extern "C" fn md_free(ptr: u32, len: u32) {
    let slice = std::ptr::slice_from_raw_parts_mut(ptr as *mut u8, len as usize);
    drop(Box::from_raw(slice));
}

/// # Safety
/// `ptr` must point to `len` bytes written by the caller via `md_alloc`.
#[no_mangle]
pub unsafe extern "C" fn md_render(ptr: u32, len: u32, dark: u32) -> u64 {
    let input = std::slice::from_raw_parts(ptr as *const u8, len as usize);
    let markdown = String::from_utf8_lossy(input);
    let theme = if dark == 1 { Theme::Dark } else { Theme::Light };
    let html = renderer::render_to_html(&markdown, theme).into_bytes().into_boxed_slice();
    let (out_ptr, out_len) = into_raw_slice(html);
    ((out_ptr as u64) << 32) | out_len as u64
}
