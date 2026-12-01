import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
export const signAccess = (u:any) => jwt.sign({id:u.id,role:u.role,email:u.email}, process.env.JWT_SECRET||"dev", {expiresIn:"15m"});
export const signRefresh = (u:any) => jwt.sign({id:u.id,type:"refresh",jti:randomUUID()}, process.env.JWT_REFRESH_SECRET||"devrefresh", {expiresIn:"7d"});
export const verifyAccess = (t:string) => jwt.verify(t, process.env.JWT_SECRET||"dev") as any;
export const verifyRefresh = (t:string) => jwt.verify(t, process.env.JWT_REFRESH_SECRET||"devrefresh") as any;
