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
export const samples = ['下山が好きなの。', 'I just like the way down.']
