import Link from "next/link";
import { getFacts } from "@/lib/data";
import { displayPhone } from "@/lib/format";

export const LoginTop = () => (
  <div className="ltop">
    <Link className="brand" href="/" aria-label="LMF home"><img src="/brand/logos/lmf-symbol-red.svg" alt="" /><span>LMF</span></Link>
    <Link className="mback" href="/">Website</Link>
  </div>
);

export async function LoginHelp() {
  const { phone } = await getFacts();
  return phone ? <p className="small">Trouble logging in? Call <a href={`tel:${phone}`}>{displayPhone(phone)}</a></p> : null;
}
