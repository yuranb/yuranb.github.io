import { scrypt, randomBytes, timingSafeEqual, createHmac } from 'node:crypto';
import { promisify } from 'node:util';

const run = promisify(scrypt);
const N = 32768, R = 8, P = 3, HOURS = 12;
const derive = (pass, salt, n, r, p) => run(pass.normalize('NFKC'), salt, 32, { N: n, r, p, maxmem: 256 * n * r });

// Stored form: scrypt.N.r.p.salt.hash
export async function hashPasscode(pass) {
	const salt = randomBytes(16);
	return ['scrypt', N, R, P, salt.toString('base64url'), (await derive(pass, salt, N, R, P)).toString('base64url')].join('.');
}
export async function checkPasscode(pass, stored) {
	const [, n, r, p, salt, hash] = stored.split('.');
	const want = Buffer.from(hash, 'base64url');
	return timingSafeEqual(await derive(pass, Buffer.from(salt, 'base64url'), +n, +r, +p), want);
}
export const goodHash = (s) => /^scrypt\.\d+\.\d+\.\d+\.[\w-]{22}\.[\w-]{43}$/.test(s ?? '');

// Signed, stateless session. Changing the passcode or the secret signs everyone out.
export function sessions({ secret, hash, shopId, secure, now }) {
	const name = secure ? '__Host-dabian-' + shopId : 'owner-' + shopId;
	const sign = (s) => createHmac('sha256', secret).update(`session:${shopId}:${hash}:${s}`).digest();
	const cookie = (v, age) => `${name}=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
	return {
		open() {
			const body = `${now() + HOURS * 3600000}.${randomBytes(9).toString('base64url')}`;
			return cookie(`${body}.${sign(body).toString('base64url')}`, HOURS * 3600);
		},
		close: () => cookie('', 0),
		valid(header = '') {
			const raw = header.split(/;\s*/).find((c) => c.startsWith(name + '='))?.slice(name.length + 1) ?? '';
			const cut = raw.lastIndexOf('.'), body = raw.slice(0, cut), got = Buffer.from(raw.slice(cut + 1), 'base64url'), want = sign(body);
			return cut > 0 && got.length === want.length && timingSafeEqual(got, want) && Number(body.split('.')[0]) > now();
		},
	};
}
export function limiter(max, ms, now) {
	const seen = new Map();
	const use = (key) => {
		const t = now();
		let e = seen.get(key);
		if (!e || t >= e.until || t < e.until - ms) {
			if (seen.size > 5000) for (const [k, x] of seen) if (t >= x.until || seen.size > 4000) seen.delete(k);
			seen.set(key, (e = { n: 0, until: t + ms }));
		}
		return ++e.n <= max;
	};
	use.clear = (key) => seen.delete(key);
	return use;
}
