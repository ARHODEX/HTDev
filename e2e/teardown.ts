import { rmSync } from 'node:fs';
import path from 'node:path';
export default function teardown() {
  const root=process.env.E2E_MEDIA_ROOT;
  if(root && path.basename(root).startsWith('dxcode-e2e-media-')) rmSync(root,{recursive:true,force:true});
}
