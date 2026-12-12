export interface MediaUploadResult {
  storageKey: string;
  folderId: string;
}

export interface MediaProvider {
  readonly providerName: string;

  uploadFile(input: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    folderId: string;
    visibility: "public" | "private";
  }): Promise<MediaUploadResult>;

  replaceFile(input: {
    storageKey: string;
    buffer: Buffer;
    mimeType: string;
  }): Promise<void>;

  setVisibility(
    storageKey: string,
    visibility: "public" | "private"
  ): Promise<{ isPubliclyAccessible: boolean; externalUrl?: string }>;

  getFileBuffer(storageKey: string): Promise<{ buffer: Buffer; mimeType?: string }>;

  deleteFile(storageKey: string): Promise<void>;
}
