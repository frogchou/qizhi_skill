#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use futures_util::StreamExt;
use reqwest::{Client, Response, Url, multipart, redirect::Policy};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{io::Write, sync::Mutex, time::Duration};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use uuid::Uuid;

type Result<T> = std::result::Result<T, String>;
#[derive(Clone)]
struct Session {
    id: String,
    origin: String,
    token: String,
    http: Client,
}
type Store = Mutex<Option<Session>>;
fn origin(input: &str) -> Result<String> {
    let url = Url::parse(input).map_err(|_| "中台地址无效")?;
    if !matches!(url.scheme(), "http" | "https")
        || url.host().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.path() != "/"
        || url.query().is_some()
        || url.fragment().is_some()
    {
        return Err("请填写 HTTP 或 HTTPS 中台根地址，不含账号、路径、查询参数和片段".into());
    }
    Ok(url.origin().ascii_serialization())
}
fn segment(value: &str) -> Result<&str> {
    if value.is_empty()
        || value.len() > 160
        || !value
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-_".contains(&c))
    {
        return Err("标识无效".into());
    }
    Ok(value)
}
impl Session {
    fn get(store: &Store, id: &str) -> Result<Self> {
        store
            .lock()
            .unwrap()
            .as_ref()
            .filter(|s| s.id == id)
            .cloned()
            .ok_or_else(|| "请重新连接".into())
    }
    fn request(&self, path: &str, post: bool) -> reqwest::RequestBuilder {
        let url = format!("{}{}", self.origin, path);
        let builder = if post {
            self.http.post(url)
        } else {
            self.http.get(url)
        };
        builder.bearer_auth(&self.token)
    }
}
async fn checked(req: reqwest::RequestBuilder) -> Result<Response> {
    let r = req
        .send()
        .await
        .map_err(|_| "网络异常，写入结果可能未知，请先刷新核对")?;
    if !r.status().is_success() {
        return Err(format!("中台返回 HTTP {}", r.status().as_u16()));
    }
    Ok(r)
}
async fn read(req: reqwest::RequestBuilder) -> Result<Value> {
    let data: Value = checked(req)
        .await?
        .json()
        .await
        .map_err(|_| "中台响应格式错误")?;
    if data["ok"] == false {
        return Err("中台未完成请求，请检查权限和服务状态".into());
    }
    Ok(data)
}
#[tauri::command]
async fn connect(store: State<'_, Store>, endpoint: String, token: String) -> Result<String> {
    let http = Client::builder()
        .redirect(Policy::none())
        .timeout(Duration::from_secs(35))
        .build()
        .map_err(|_| "网络组件不可用")?;
    let id = Uuid::new_v4().to_string();
    let s = Session {
        id: id.clone(),
        origin: origin(&endpoint)?,
        token,
        http,
    };
    let user = read(s.request("/v1/session", false)).await?;
    if user["role"] != "user" && user["role"] != "admin" {
        return Err("用户身份无效".into());
    }
    *store.lock().unwrap() = Some(s);
    Ok(id)
}
#[tauri::command]
fn disconnect(store: State<'_, Store>) {
    *store.lock().unwrap() = None
}

fn route(op: &str, args: &Value) -> Result<(String, bool)> {
    let task = || segment(args["id"].as_str().unwrap_or_default());
    let offset = || args["offset"].as_u64().unwrap_or(0);
    Ok(match op {
        "tasks" | "monitor" | "deliveries" => (
            format!("/v1/factory/{op}?limit=50&offset={}", offset()),
            false,
        ),
        "capabilities" => ("/v1/tasks/capability-options".into(), false),
        "knowledge_datasets_list"
        | "knowledge_search"
        | "knowledge_document_read"
        | "knowledge_documents_list" => (format!("/v1/knowledge/{op}"), true),
        "detail" => (format!("/v1/tasks/{}", task()?), false),
        "interaction" | "respond" => {
            let q = segment(args["interaction"].as_str().unwrap_or_default())?;
            let suffix = if op == "respond" { "/respond" } else { "" };
            (
                format!("/v1/tasks/{}/interactions/{q}{suffix}", task()?),
                op == "respond",
            )
        }
        "review" | "stop" => (format!("/v1/tasks/{}/{op}", task()?), true),
        "create" => ("/v1/tasks".into(), true),
        _ => return Err("未支持的工作台操作".into()),
    })
}
#[tauri::command]
async fn call(store: State<'_, Store>, session: String, op: String, args: Value) -> Result<Value> {
    let s = Session::get(&store, &session)?;
    let (path, post) = route(&op, &args)?;
    let mut req = s.request(&path, post);
    if post {
        req = req.json(&args["body"])
    }
    if let Some(key) = args["key"].as_str() {
        req = req.header("Idempotency-Key", segment(key)?)
    }
    read(req).await
}

// Each subscription ends at the first new event. The UI reconciles from the authoritative snapshot.
#[tauri::command]
async fn watch(
    store: State<'_, Store>,
    session: String,
    id: String,
    after: String,
) -> Result<String> {
    let s = Session::get(&store, &session)?;
    wait_for_activity(&s, &id, after).await
}

async fn wait_for_activity(s: &Session, id: &str, after: String) -> Result<String> {
    let root = format!("/v1/tasks/{}/events/stream", segment(id)?);
    let ticket = read(s.request(&format!("{root}-ticket"), true).json(&json!({}))).await?;
    let url = Url::parse_with_params(
        &format!("{}{root}", s.origin),
        [("ticket", ticket["ticket"].as_str().ok_or("缺少事件票据")?)],
    )
    .map_err(|_| "事件地址无效")?;
    let mut stream = checked(
        s.http
            .get(url)
            .header(
                "Last-Event-ID",
                after.parse::<u64>().map_err(|_| "游标无效")?,
            )
            .timeout(Duration::from_secs(22)),
    )
    .await?
    .bytes_stream();
    let mut line = Vec::new();
    while let Some(chunk) = stream.next().await {
        let bytes = match chunk {
            Ok(b) => b,
            Err(e) if e.is_timeout() => return Ok(after),
            Err(_) => return Err("事件连接中断".into()),
        };
        for b in bytes {
            if b == b'\n' {
                if let Some(value) = line.strip_prefix(b"id:") {
                    return std::str::from_utf8(value)
                        .ok()
                        .and_then(|v| v.trim().parse::<u64>().ok())
                        .map(|v| v.to_string())
                        .ok_or("事件编号无效".into());
                }
                line.clear();
            } else if line.len() < 128 {
                line.push(b)
            }
        }
    }
    Err("事件连接结束".into())
}
#[tauri::command]
async fn upload(
    store: State<'_, Store>,
    session: String,
    id: Option<String>,
    name: String,
    data: Vec<u8>,
) -> Result<String> {
    let s = Session::get(&store, &session)?;
    if data.len() > 8 * 1024 * 1024 || name.contains(['\r', '\n', '/', '\\', '"']) {
        return Err("附件大小或名称无效".into());
    }
    let path = match id {
        Some(task) => format!("/v1/tasks/{}/inputs/uploads", segment(&task)?),
        None => "/v1/task-inputs/uploads".into(),
    };
    let form = multipart::Form::new().part("file", multipart::Part::bytes(data).file_name(name));
    let result = read(s.request(&path, true).multipart(form)).await?;
    result["upload"]["id"]
        .as_str()
        .map(String::from)
        .ok_or("缺少附件回执".into())
}
const DOWNLOAD_MAX: u64 = 64 * 1024 * 1024;
const PREVIEW_MAX: u64 = 4 * 1024 * 1024;

async fn verified_file(s: &Session, id: &str, file: &Value, limit: u64) -> Result<Vec<u8>> {
    let size = file["sizeBytes"].as_u64().ok_or("缺少文件大小")?;
    if size > limit {
        return Err(if limit == PREVIEW_MAX {
            "文件超过 4 MiB，请下载后查看"
        } else {
            "请通过栖知桌面下载超过 64 MiB 的文件"
        }
        .into());
    }
    let path = format!(
        "/v1/tasks/{}/artifacts/{}",
        segment(id)?,
        segment(file["id"].as_str().unwrap_or_default())?
    );
    let mut stream = checked(s.request(&path, false)).await?.bytes_stream();
    let mut data = Vec::new();
    while let Some(chunk) = stream.next().await {
        let bytes = chunk.map_err(|_| "下载中断")?;
        if (data.len() + bytes.len()) as u64 > size {
            return Err("文件大小校验失败".into());
        }
        data.extend_from_slice(&bytes);
    }
    if data.len() as u64 != size || file["sha256"] != format!("{:x}", Sha256::digest(&data)) {
        return Err("文件校验失败，未保存".into());
    }
    Ok(data)
}

#[tauri::command]
async fn preview(
    store: State<'_, Store>,
    session: String,
    id: String,
    file: Value,
) -> Result<tauri::ipc::Response> {
    let s = Session::get(&store, &session)?;
    Ok(tauri::ipc::Response::new(
        verified_file(&s, &id, &file, PREVIEW_MAX).await?,
    ))
}

#[tauri::command]
async fn download(
    app: AppHandle,
    store: State<'_, Store>,
    session: String,
    id: String,
    file: Value,
) -> Result<bool> {
    let s = Session::get(&store, &session)?;
    let Some(dest) = destination(&app, &file)? else {
        return Ok(false);
    };
    let data = verified_file(&s, &id, &file, DOWNLOAD_MAX).await?;
    save(&dest, &data)
}

#[tauri::command]
async fn save_text(app: AppHandle, name: String, body: String) -> Result<bool> {
    if !name.ends_with(".md") && !name.ends_with(".txt") {
        return Err("仅支持导出 Markdown 或文本".into());
    }
    let Some(dest) = destination(&app, &json!({"fileName":name}))? else {
        return Ok(false);
    };
    save(&dest, body.as_bytes())
}

fn destination(app: &AppHandle, file: &Value) -> Result<Option<std::path::PathBuf>> {
    let name = file["fileName"]
        .as_str()
        .unwrap_or("delivery")
        .replace(|c: char| c.is_control() || r#"<>:"/\|?*"#.contains(c), "_");
    let Some(dest) = app.dialog().file().set_file_name(name).blocking_save_file() else {
        return Ok(None);
    };
    let path_out = dest.into_path().map_err(|_| "请选择本地文件")?;
    Ok(Some(path_out))
}

fn save(path_out: &std::path::Path, data: &[u8]) -> Result<bool> {
    let mut f = std::fs::File::create_new(path_out).map_err(|_| "请选择新的可写文件名")?;
    f.write_all(data)
        .and_then(|_| f.sync_all())
        .map_err(|_| "写入失败，文件可能不完整")?;
    Ok(true)
}
// A normal close returns zero. Only a mounted WebView in the requested build
// may return the probe's success code, including when a shared Cargo cache is used.
#[tauri::command]
fn workbench_ready(app: AppHandle, name: String) {
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--qizhi-build-probe")) {
        let expected = std::env::args_os().nth(2);
        app.exit(
            if expected.as_deref() == Some(std::ffi::OsStr::new(&name)) {
                42
            } else {
                43
            },
        );
    }
}
fn main() {
    tauri::Builder::default()
        .manage(Store::default())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            connect,
            disconnect,
            call,
            watch,
            upload,
            preview,
            download,
            save_text,
            workbench_ready
        ])
        .run(tauri::generate_context!())
        .expect("启动失败");
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn event_ticket_is_single_use_and_cursor_is_resumed() {
        use std::{
            io::{BufRead, BufReader},
            net::TcpListener,
        };
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let endpoint = format!("http://{}", listener.local_addr().unwrap());
        let server = std::thread::spawn(move || {
            for index in 0..4 {
                let (mut socket, _) = listener.accept().unwrap();
                let mut request = String::new();
                let mut reader = BufReader::new(&socket);
                loop {
                    let mut line = String::new();
                    if reader.read_line(&mut line).unwrap() == 0 || line == "\r\n" {
                        break;
                    }
                    request.push_str(&line.to_ascii_lowercase())
                }
                let n = index / 2;
                let body = if index % 2 == 0 {
                    assert!(request.starts_with("post /v1/tasks/t/events/stream-ticket "));
                    assert!(request.contains("authorization: bearer sample"));
                    let mut data = [0; 2];
                    std::io::Read::read_exact(&mut reader, &mut data).unwrap();
                    json!({"ticket":format!("once{n}")}).to_string()
                } else {
                    assert!(
                        request
                            .starts_with(&format!("get /v1/tasks/t/events/stream?ticket=once{n} "))
                    );
                    assert!(request.contains(&format!("last-event-id: {}", 40 + n)));
                    assert!(!request.contains("authorization:"));
                    format!(
                        "event: snapshot\ndata: {{}}\n\nid: {}\nevent: activity\ndata: {{}}\n\n",
                        41 + n
                    )
                };
                write!(
                    socket,
                    "HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}",
                    body.len(),
                    body
                )
                .unwrap();
            }
        });
        tauri::async_runtime::block_on(async {
            let session = Session {
                id: "demo".into(),
                origin: endpoint,
                token: "sample".into(),
                http: Client::builder()
                    .no_proxy()
                    .timeout(Duration::from_secs(5))
                    .build()
                    .unwrap(),
            };
            let cursor = wait_for_activity(&session, "t", "40".into()).await.unwrap();
            assert_eq!(cursor, "41");
            assert_eq!(
                wait_for_activity(&session, "t", cursor).await.unwrap(),
                "42"
            );
        });
        server.join().unwrap();
    }
    #[test]
    fn artifact_bytes_are_verified_before_preview_or_save() {
        use std::{
            io::{BufRead, BufReader},
            net::TcpListener,
        };
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let s = Session {
            id: "demo".into(),
            origin: format!("http://{}", listener.local_addr().unwrap()),
            token: "sample".into(),
            http: Client::builder()
                .no_proxy()
                .timeout(Duration::from_secs(5))
                .build()
                .unwrap(),
        };
        let body = "## 交付".as_bytes();
        let server = std::thread::spawn(move || {
            for _ in 0..3 {
                let (mut socket, _) = listener.accept().unwrap();
                let headers = BufReader::new(&socket)
                    .lines()
                    .map(|line| line.unwrap().to_ascii_lowercase())
                    .take_while(|l| !l.is_empty())
                    .collect::<Vec<_>>();
                assert!(headers[0].starts_with("get /v1/tasks/t/artifacts/f "));
                assert!(headers.contains(&"authorization: bearer sample".to_string()));
                write!(
                    socket,
                    "HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Length: {}\r\n\r\n",
                    body.len()
                )
                .unwrap();
                socket.write_all(body).unwrap();
            }
        });
        tauri::async_runtime::block_on(async {
            let mut file = json!({"id":"f","sizeBytes":body.len(),"sha256":format!("{:x}",Sha256::digest(body))});
            assert!(verified_file(&s, "t", &file, 2).await.is_err());
            assert_eq!(
                verified_file(&s, "t", &file, PREVIEW_MAX).await.unwrap(),
                body
            );
            let data = verified_file(&s, "t", &file, DOWNLOAD_MAX).await.unwrap();
            let path = std::env::temp_dir().join(format!("qizhi-{}.md", Uuid::new_v4()));
            assert!(save(&path, &data).unwrap());
            assert!(save(&path, b"other").is_err());
            assert_eq!(std::fs::read(&path).unwrap(), body);
            std::fs::remove_file(path).unwrap();
            file["sha256"] = json!("invalid");
            assert!(verified_file(&s, "t", &file, DOWNLOAD_MAX).await.is_err());
        });
        server.join().unwrap();
    }
    #[test]
    fn addresses() {
        for url in [
            "http://localhost:3000",
            "http://example.com:3010",
            "http://203.0.113.17:3010",
            "http://[2001:db8::1]:3010",
            "http://192.168.1.10:3010",
            "https://work.example",
        ] {
            assert_eq!(origin(url).unwrap(), url);
        }
        for u in [
            "ftp://example.com",
            "http://example.com?extra",
            "http://example.com/#fragment",
            "https://user@example.com",
            "https://example.com/a",
        ] {
            assert!(origin(u).is_err())
        }
    }
    #[test]
    fn routes() {
        assert!(route("packages", &json!({})).is_err());
        assert!(route("detail", &json!({"id":"../tokens"})).is_err());
        assert_eq!(
            route("respond", &json!({"id":"t","interaction":"q"})).unwrap(),
            ("/v1/tasks/t/interactions/q/respond".into(), true)
        );
    }
}
