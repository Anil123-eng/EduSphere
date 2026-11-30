import { Request, Response, NextFunction } from "express";
import { verifyAccess } from "../utils/jwt";
import { q } from "../db";

export interface AuthReq extends Request { user?: any; }
export async function auth(req: AuthReq, res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return res.status(401).json({error:"unauthorized"});
  try {
    const p = verifyAccess(h.slice(7));
    const r = await q("SELECT id,email,name,role FROM users WHERE id=$1", [p.id]);
    if (!r.rows[0]) return res.status(401).json({error:"unauthorized"});
    req.user = r.rows[0];
    next();
  } catch { return res.status(401).json({error:"unauthorized"}); }
}
export function requireRole(...roles: string[]) {
  return (req: AuthReq, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({error:"forbidden"});
    next();
  };
}
