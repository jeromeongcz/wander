// File metadata read from the Hugging Face tree API at the pinned repository revision.
// The SHA-256 values are the LFS object digests; no model weights are part of the source tree.
export const WHISPER_REPOSITORY = 'ggerganov/whisper.cpp';
export const WHISPER_REVISION = '5359861c739e955e79d9a303bcbc70fb988958b1';
const source = file => `https://huggingface.co/${WHISPER_REPOSITORY}/resolve/${WHISPER_REVISION}/${file}`;
const languages = Object.freeze({ English: 'en', Filipino: 'tl', Tagalog: 'tl' });
const model = (id,name,file,bytes,sha256,description) => Object.freeze({
  id,name,file,bytes,sha256,source:source(file),revision:WHISPER_REVISION,repository:WHISPER_REPOSITORY,description,
  license:'MIT (upstream model card)', commercialEligibility:'review-required', languages,
  runtime:'whisper.cpp CLI', acceleration:'CPU path validated by CLI; GPU acceleration unknown until host validation',
  compatibility:'benchmark-required',
});

export const WHISPER_MODELS = Object.freeze([
  model('whisper-tiny','Whisper Tiny','ggml-tiny.bin',77691713,'be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21','Smallest multilingual model.'),
  model('whisper-base','Whisper Base','ggml-base.bin',147951465,'60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe','Compact multilingual model.'),
  model('whisper-small','Whisper Small','ggml-small.bin',487601967,'1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b','Existing multilingual baseline.'),
  model('whisper-medium','Whisper Medium','ggml-medium.bin',1533763059,'6c14d5adee5f86394037b4e4e8b59f1673b6cee10e3cf0b11bbdbee79c156208','Larger multilingual model.'),
  model('whisper-turbo-q5','Whisper Turbo Q5','ggml-large-v3-turbo-q5_0.bin',574041195,'394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2','Quantized multilingual Turbo candidate.'),
  model('whisper-large-v3-q5','Whisper Large V3 Q5','ggml-large-v3-q5_0.bin',1081140203,'d75795ecff3f83b5faa89d1900604ad8c780abd5739fae406de19f23ecd98ad1','Quantized multilingual Large V3 candidate.'),
  model('whisper-turbo','Whisper Turbo','ggml-large-v3-turbo.bin',1624555275,'1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69','Multilingual Turbo model.'),
  model('whisper-large-v3','Whisper Large V3','ggml-large-v3.bin',3095033483,'64d182b440b98d5203c4f9bd541544d84c605196c4f7b845dfa11fb23594d1e2','Largest multilingual model in this catalog.'),
]);
export const whisperModel = id => WHISPER_MODELS.find(item => item.id === id) ?? null;
