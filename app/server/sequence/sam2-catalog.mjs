/**
 * SAM 2.1's optional subject segmentation catalog. Checkpoint versions pin the
 * Hugging Face model commit and verify its LFS SHA-256; SAM2 runtime code is a
 * separate runtime with its own explicit installation review.
 *
 * Upstream code: facebookresearch/sam2 at 2b90b9f5ceec907a1c18123530e92e794ad901a4
 * Model cards: facebook/sam2.1-hiera-{tiny,small,large}; Apache-2.0.
 */
const entry=(id,name,revision,filename,bytes,sha256)=>Object.freeze({
  id,name,description:'SAM 2.1 subject segmentation checkpoint. Inference requires a separately installed SAM2 runtime.',
  classification:'model',supportedVersions:Object.freeze([revision]),upstream:'https://github.com/facebookresearch/sam2',
  artifactSource:`https://huggingface.co/facebook/${id}/resolve/${revision}/${filename}`,
  artifact:Object.freeze({version:revision,url:`https://huggingface.co/facebook/${id}/resolve/${revision}/${filename}`,filename,bytes,sha256}),
  downloadBytes:bytes,installedBytes:bytes,temporaryBytes:bytes,dependencies:Object.freeze(['sam2-runtime-manual']),
  operatingSystems:Object.freeze(['darwin','linux','win32']),architectures:Object.freeze(['arm64','x64']),
  cpuRequirements:'Unknown; benchmark required',gpuRequirements:'Optional accelerator support depends on the installed PyTorch build.',
  minimumRamBytes:null,minimumVramBytes:null,requiredAcceleration:null,
  capabilities:Object.freeze(['image-segmentation','video-object-tracking']),languages:Object.freeze([]),
  license:'Apache-2.0 (SAM2 code and listed model card)',commercialEligibility:'Apache-2.0; verify rights for input media',
  installationMethod:'verified-checkpoint-download',maintenance:'supported',available:true,
});

export const SAM2_CATALOG=Object.freeze([
  entry('sam2.1-hiera-tiny','SAM 2.1 Hiera Tiny','de431c4043854a71d8101e17995dfe596bf101a5','sam2.1_hiera_tiny.pt',156008466,'7402e0d864fa82708a20fbd15bc84245c2f26dff0eb43a4b5b93452deb34be69'),
  entry('sam2.1-hiera-small','SAM 2.1 Hiera Small','ee5bba1d82bb8749febdf90f45e84b687142ba03','sam2.1_hiera_small.pt',184416285,'6d1aa6f30de5c92224f8172114de081d104bbd23dd9dc5c58996f0cad5dc4d38'),
  entry('sam2.1-hiera-large','SAM 2.1 Hiera Large','665f8e2ad61cf5f53d65644ff27c8ee525124610','sam2.1_hiera_large.pt',898083611,'2647878d5dfa5098f2f8649825738a9345572bae2d4350a2468587ece47dd318'),
]);

export const SAM2_UPSTREAM={
  repository:'https://github.com/facebookresearch/sam2',
  revision:'2b90b9f5ceec907a1c18123530e92e794ad901a4',
  license:'Apache-2.0',
  python:'>=3.10',torch:'>=2.5.1',torchvision:'>=0.20.1',
  windows:'Windows x64 offers an experimental native Python runtime or Ubuntu WSL CPU. Native inference requires validation on the host.',
  install:'Install the private runtime from WanderHub. On Windows, check native Python prerequisites or select a ready Ubuntu WSL distribution.',
};
