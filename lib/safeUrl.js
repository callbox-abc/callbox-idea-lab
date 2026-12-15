import { lookup } from "node:dns/promises";
import net from "node:net";

// Block anything that is not a normal public web address, so the server can't be pointed at
// localhost, a private network or a cloud metadata endpoint.
export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    return v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("ff");
  }
  return true;
}

// Returns { ok: true, url } or { ok: false, error }.
export async function checkPublicUrl(input) {
  let u;
  try {
    u = new URL(String(input).trim());
  } catch {
    return { ok: false, error: "That doesn't look like a valid link. Include https://" };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, error: "Only http and https links are supported." };
  if (u.username || u.password) return { ok: false, error: "Links with a username or password are not supported." };
  if (u.port && u.port !== "80" && u.port !== "443") return { ok: false, error: "Only standard web ports are supported." };
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return { ok: false, error: "That address isn't a public website." };
  if (net.isIP(host)) return isPrivateIp(host) ? { ok: false, error: "That address isn't a public website." } : { ok: true, url: u };
  try {
    const addrs = await lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) return { ok: false, error: "That address isn't a public website." };
  } catch {
    return { ok: false, error: "Couldn't find that website. Check the link." };
  }
  return { ok: true, url: u };
}
