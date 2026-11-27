import { mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createCipheriv, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { PrismaClient } from '../packages/database/src';

/** Actual locally generated H.264/AES-HLS, served by production authorization/delivery code. */
export async function createVodFixture(db:PrismaClient, courseId:string) {
  const module=await db.curriculumModule.create({data:{courseId,title:'جلسه آزمایشی'}});
  const lesson=await db.lesson.create({data:{courseId,moduleId:module.id,title:'ویدیوی آزمایشی',playbackProvider:'DX_VOD',reviewStatus:'PUBLISHED'}});
  const asset=await db.videoAsset.create({data:{courseId,lessonId:lesson.id,status:'APPROVED',masterObjectKey:'test/source.mp4',storageBackend:'local'}});
  const version=await db.videoAssetVersion.create({data:{videoAssetId:asset.id,version:1}});
  await db.lesson.update({where:{id:lesson.id},data:{activeVideoAssetId:asset.id}});
  const root=process.env.E2E_MEDIA_ROOT!;
  const directory=path.join(root,'packages',`courses/${courseId}/assets/${asset.id}/v1/hls`);
  const stream=path.join(directory,'stream_0'); mkdirSync(stream,{recursive:true});
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc=size=320x180:rate=15','-t','4','-pix_fmt','yuv420p','-c:v','libx264','-g','15','-hls_time','1','-hls_list_size','0','-hls_segment_filename',path.join(stream,'seg_%05d.ts'),path.join(stream,'index.m3u8')]);
  const key=randomBytes(16),iv=randomBytes(16),keyId=randomBytes(16).toString('hex');
  for(const file of readdirSync(stream).filter(file=>file.endsWith('.ts'))) {
    const cipher=createCipheriv('aes-128-cbc',key,iv);
    const target=path.join(stream,file);writeFileSync(target,Buffer.concat([cipher.update(readFileSync(target)),cipher.final()]));
  }
  const variant=path.join(stream,'index.m3u8');
  writeFileSync(variant,readFileSync(variant,'utf8').replace('#EXTM3U',`#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="urn:zharfa:vod-key:${keyId}",IV=0x${iv.toString('hex')}`));
  writeFileSync(path.join(directory,'master.m3u8'),'#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=400000,RESOLUTION=320x180\nstream_0/index.m3u8\n');
  const req=createRequire(path.resolve('apps/api/package.json'));
  const {wrapContentKeyBytesForTest,buildKeyObjectKey}=req(path.resolve('apps/api/dist/vod/delivery/content-key-material.js'));
  const keyPath=path.join(root,'keys',buildKeyObjectKey({assetId:asset.id,version:1,keyId}));
  mkdirSync(path.dirname(keyPath),{recursive:true});writeFileSync(keyPath,key);
  await db.videoContentKey.create({data:{videoAssetId:asset.id,versionId:version.id,keyId,wrappedKey:wrapContentKeyBytesForTest({key,iv}),algorithm:'HLS-AES-128'}});
  return {lesson,asset,directory};
}
