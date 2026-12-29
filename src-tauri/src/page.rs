//! One page off the web: the job post somebody gave the link of.

use reqwest::dns::{Addrs, Name, Resolve, Resolving};
use reqwest::{redirect, Client, Url};
use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::sync::Arc;
use std::time::Duration;

/// Far more than any job post needs.
const LIMIT: usize = 8 << 20;
const REFUSED: &str = "That site shows its posts only in the browser.";

/// An ordinary address on the web, not a file and nothing on this Mac or its network.
fn public(url: &Url) -> bool {
    let Some(host) = url.domain() else {
        return false;
    };
    let last = host.trim_end_matches('.').rsplit('.').next().unwrap_or("");
    url.scheme() == "https"
        && url.port().is_none()
        && url.username().is_empty()
        && host.trim_end_matches('.').contains('.')
        && ![
            "local",
            "localhost",
            "internal",
            "lan",
            "home",
            "arpa",
            "test",
        ]
        .contains(&last)
}

/// An address out on the internet. A name in a link can stand for a router or a printer just as well.
fn outside(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v) => {
            let [a, b, c, _] = v.octets();
            !(v.is_private()
                || v.is_loopback()
                || v.is_link_local()
                || v.is_documentation()
                || v.is_multicast()
                || a == 0
                || a >= 240
                || (a == 100 && (64..128).contains(&b))
                || (a == 192 && b == 0 && c == 0)
                || (a == 198 && (b == 18 || b == 19)))
        }
        IpAddr::V6(v) => {
            let s = v.segments();
            // Where there is only IPv6, an IPv4 address comes wrapped in one.
            let wrapped = v
                .to_ipv4_mapped()
                .or((s[..6] == [0x64, 0xff9b, 0, 0, 0, 0]).then(|| {
                    let [a, b] = s[6].to_be_bytes();
                    let [c, d] = s[7].to_be_bytes();
                    Ipv4Addr::new(a, b, c, d)
                }));
            match wrapped {
                Some(v4) => outside(IpAddr::V4(v4)),
                None => {
                    s[0] & 0xe000 == 0x2000
                        && s[0] != 0x2002
                        && !(s[0] == 0x2001 && (s[1] == 0 || s[1] == 0xdb8))
                }
            }
        }
    }
}

/// Looks names up, and only hands out addresses on the internet.
struct Outside;
impl Resolve for Outside {
    fn resolve(&self, name: Name) -> Resolving {
        Box::pin(async move {
            let found: Vec<SocketAddr> = tokio::net::lookup_host((name.as_str(), 0))
                .await?
                .filter(|a| outside(a.ip()))
                .collect();
            if found.is_empty() {
                return Err("not an address on the internet".into());
            }
            Ok(Box::new(found.into_iter()) as Addrs)
        })
    }
}

fn client(allowed: fn(&Url) -> bool) -> Result<Client, String> {
    Client::builder()
        // A proxy would look the names up itself.
        .no_proxy()
        .dns_resolver(Arc::new(Outside))
        .user_agent(concat!(
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Resumiere/",
            env!("CARGO_PKG_VERSION")
        ))
        .timeout(Duration::from_secs(20))
        .redirect(redirect::Policy::custom(move |next| {
            if next.previous().len() > 8 || !allowed(next.url()) {
                next.stop()
            } else {
                next.follow()
            }
        }))
        .build()
        .map_err(|e| e.to_string())
}

async fn get(client: &Client, url: Url) -> Result<String, String> {
    let lost = |e: reqwest::Error| {
        if e.is_timeout() {
            "The site took too long to answer.".to_string()
        } else {
            "Could not reach the site. Check the link and your internet connection.".to_string()
        }
    };
    let mut res = client
        .get(url)
        .header("Accept", "text/html,application/xhtml+xml")
        .header("Accept-Language", "en")
        .send()
        .await
        .map_err(lost)?;
    match res.status().as_u16() {
        200..=299 => {}
        404 | 410 => return Err("The post isn’t there any more.".into()),
        300..=399 | 401 | 403 | 405 | 406 | 429 | 451 | 503 | 999 => return Err(REFUSED.into()),
        s => return Err(format!("The site answered with an error ({s}).")),
    }
    let kind = res
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("text/html")
        .to_ascii_lowercase();
    if !kind.contains("html") && !kind.starts_with("text/plain") {
        return Err("That link isn’t a page with a job post.".into());
    }
    let mut page = Vec::new();
    while let Some(part) = res.chunk().await.map_err(lost)? {
        if page.len() + part.len() > LIMIT {
            return Err("That page is too long to be a job post.".into());
        }
        page.extend_from_slice(&part);
    }
    Ok(crate::files::decode(&page))
}

/// The page at a link, as the site sends it. Asked for once, without cookies.
#[tauri::command]
pub async fn read_page(url: String) -> Result<String, String> {
    let mut url = Url::parse(url.trim()).map_err(|_| "That isn’t a web address.".to_string())?;
    if url.scheme() == "http" {
        let _ = url.set_scheme("https");
    }
    if !public(&url) {
        return Err("That isn’t a web address.".into());
    }
    get(&client(public)?, url).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    /// Answers each request with the next of these.
    fn site(answers: Vec<impl AsRef<[u8]> + Send + 'static>) -> Url {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let at = format!("http://{}/job", listener.local_addr().unwrap());
        std::thread::spawn(move || {
            for a in answers {
                let (mut s, _) = listener.accept().unwrap();
                let _ = s.read(&mut [0; 4096]);
                let _ = s.write_all(a.as_ref());
            }
        });
        Url::parse(&at).unwrap()
    }
    fn answer(status: &str, kind: &str, body: &str) -> String {
        format!("HTTP/1.1 {status}\r\nContent-Type: {kind}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len())
    }
    async fn read(answers: Vec<String>) -> Result<String, String> {
        get(&client(|_| true).unwrap(), site(answers)).await
    }

    #[test]
    fn asks_only_public_sites() {
        for ok in ["https://jobs.example.com/1?a=b", "https://example.co.uk/"] {
            assert!(public(&Url::parse(ok).unwrap()), "{ok}");
        }
        for no in [
            "file:///etc/passwd",
            "http://example.com/",
            "https://localhost/x",
            "https://127.0.0.1/",
            "https://192.168.1.1/admin",
            "https://[::1]/",
            "https://printer.local/",
            "https://router.lan/",
            "https://example.com:8443/",
            "https://me:secret@example.com/",
            "ftp://example.com/",
        ] {
            assert!(!public(&Url::parse(no).unwrap()), "{no}");
        }
    }

    #[test]
    fn knows_the_internet_from_the_house() {
        let at = |s: &str| outside(s.parse().unwrap());
        for yes in [
            "93.184.216.34",
            "8.8.8.8",
            "2606:4700::1111",
            "::ffff:8.8.8.8",
            "64:ff9b::808:808",
        ] {
            assert!(at(yes), "{yes}");
        }
        for no in [
            "127.0.0.1",
            "10.0.0.1",
            "172.16.3.4",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "0.0.0.0",
            "198.18.0.1",
            "224.0.0.1",
            "255.255.255.255",
            "::1",
            "::",
            "fe80::1",
            "fd00::1",
            "ff02::1",
            "2002:c0a8:101::",
            "::ffff:192.168.1.1",
            "64:ff9b::c0a8:101",
        ] {
            assert!(!at(no), "{no}");
        }
    }

    #[tokio::test]
    async fn a_name_for_this_mac_leads_nowhere() {
        // Allowed by its spelling here, not by where it leads.
        let port = site(vec![answer("200 OK", "text/html", "secret")])
            .port()
            .unwrap();
        let url = Url::parse(&format!("http://localhost:{port}/")).unwrap();
        assert!(get(&client(|_| true).unwrap(), url)
            .await
            .unwrap_err()
            .contains("Could not reach"));
    }

    #[tokio::test]
    async fn reads_a_page_and_follows_a_move() {
        let page = answer(
            "200 OK",
            "text/html; charset=utf-8",
            "<h1>Cook’s helper</h1>",
        );
        assert_eq!(
            read(vec![page.clone()]).await.unwrap(),
            "<h1>Cook’s helper</h1>"
        );
        let moved = "HTTP/1.1 302 Found\r\nLocation: /job/2\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".to_string();
        assert!(read(vec![moved.clone(), page]).await.is_ok());
        // Not to somewhere it may not go.
        assert_eq!(
            get(&client(|_| false).unwrap(), site(vec![moved]))
                .await
                .unwrap_err(),
            REFUSED
        );
    }

    #[tokio::test]
    async fn reads_a_page_that_is_not_utf8() {
        let page = b"HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=windows-1252\r\nConnection: close\r\n\r\nCaf\xe9 manager \x96 \x8045,000";
        assert_eq!(
            get(&client(|_| true).unwrap(), site(vec![page]))
                .await
                .unwrap(),
            "Café manager – €45,000"
        );
    }

    #[tokio::test]
    async fn says_what_is_wrong() {
        let err = |a: String| async move { read(vec![a]).await.unwrap_err() };
        assert!(err(answer("404 Not Found", "text/html", ""))
            .await
            .contains("any more"));
        assert_eq!(
            err(answer("403 Forbidden", "text/html", "robot?")).await,
            REFUSED
        );
        assert_eq!(
            err(answer("429 Too Many Requests", "text/html", "")).await,
            REFUSED
        );
        assert!(err(answer("500 Oops", "text/html", ""))
            .await
            .contains("(500)"));
        assert!(err(answer("200 OK", "application/pdf", "%PDF"))
            .await
            .contains("job post"));
        let far = "x".repeat(LIMIT + 1);
        assert!(err(answer("200 OK", "text/html", &far))
            .await
            .contains("too long"));
        let gone = Url::parse("http://127.0.0.1:1/").unwrap();
        assert!(get(&client(|_| true).unwrap(), gone)
            .await
            .unwrap_err()
            .contains("internet"));
    }

    #[tokio::test]
    #[ignore]
    async fn reads_a_page_off_the_internet() {
        let page = read_page("http://example.com".into()).await.unwrap();
        assert!(page.contains("Example Domain"), "{page}");
    }
}
