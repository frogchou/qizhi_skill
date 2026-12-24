// Read metadata only. Do not include raw sessions, endpoints, credentials or server errors in reports.
export async function discover(origin, token, request = fetch) {
  if (!origin || !token) throw Error("需要设置 QIZHI_URL 和 QIZHI_TOKEN");
  let url;
  try {
    url = new URL(origin);
  } catch {
    throw Error("地址格式错误");
  }
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
    )
  )
    throw Error("仅接受 HTTPS 服务根地址或本地回环地址");
  async function read(path, body) {
    let res;
    try {
      res = await request(url.origin + path, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw Error("无法连接中台，请核对网络与证书");
    }
    if (!res.ok) throw Error(path + " HTTP " + res.status);
    const result = await res.json().catch(() => null);
    if (!result || result.ok === false)
      throw Error(path + " 响应无效或服务不可用");
    return result;
  }
  const session = await read("/v1/session");
  if (!["user", "admin"].includes(session.role)) throw Error("无法识别会话");
  const options = await read("/v1/tasks/capability-options");
  if (!Array.isArray(options)) throw Error("能力目录格式不兼容");
  const capabilities = options.map(
    ({ capability, displayName, description, agentId, version, effect }) => {
      if (!capability || !agentId || !version || !effect)
        throw Error("能力信息不完整");
      return { capability, displayName, description, agentId, version, effect };
    },
  );
  const datasets = [];
  let page = 1;
  while (page !== null) {
    const row = await read("/v1/knowledge/knowledge_datasets_list", {
      page,
      pageSize: 20,
    });
    if (
      !Array.isArray(row.items) ||
      (row.nextPage !== null &&
        (!Number.isSafeInteger(row.nextPage) ||
          row.nextPage <= page ||
          row.nextPage > 500))
    )
      throw Error("知识目录分页异常");
    for (const { id, name } of row.items) datasets.push({ id, name });
    page = row.nextPage;
  }
  return { role: session.role, capabilities, datasets };
}
