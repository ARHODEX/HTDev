import { Global, Module } from "@nestjs/common";
import { LocalObjectStorage } from "./local-object-storage";
import { createObjectStorageAdapter } from "./object-storage.factory";
import type { ObjectStorageAdapter } from "./object-storage.types";

export const OBJECT_STORAGE = Symbol("OBJECT_STORAGE");

@Global()
@Module({
  providers: [
    LocalObjectStorage,
    {
      provide: OBJECT_STORAGE,
      inject: [LocalObjectStorage],
      useFactory: (local: LocalObjectStorage): ObjectStorageAdapter =>
        createObjectStorageAdapter(local),
    },
  ],
  exports: [OBJECT_STORAGE, LocalObjectStorage],
})
export class ObjectStorageModule {}
