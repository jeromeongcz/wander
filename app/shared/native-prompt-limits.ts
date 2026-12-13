/** Transport safety ceiling per native prompt field, not a model token budget.
 * Compilers preserve authored content; oversized requests fail without truncation. */
export const nativePromptMaxCharacters=32_768;
