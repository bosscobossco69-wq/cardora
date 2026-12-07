import {isolatedMemberRouter} from "../../payment-draft/isolated-member-router.ts";

const handler = isolatedMemberRouter(name => process.env[name]);

export default {
 fetch(request: Request) {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "draft/txv-real-auth-20261203") {
   return Response.json({error:"NOT_FOUND"},{status:404,headers:{"Cache-Control":"no-store"}});
  }
  return handler(request);
 }
};
