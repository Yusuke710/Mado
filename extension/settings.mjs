export const defaults = {
  size: 'M',
  position: 'low',
  original: true,
}
export function preferences(config = {}) {
  const { size, position, original } = config
  return {
    size: ['S', 'M', 'L'].includes(size) ? size : defaults.size,
    position: ['low', 'high', 'top'].includes(position)
      ? position
      : defaults.position,
    original: original !== false,
  }
}
export const samples = ['え、登山は好きじゃないの？', 'You don’t like hiking?']
