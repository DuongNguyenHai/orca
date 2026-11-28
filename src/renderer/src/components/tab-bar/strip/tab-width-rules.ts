// Tabs share constrained space down to 144px; terminals reserve room for changing titles.
export const TERMINAL_TAB_CONTAINER_WIDTH_CLASSES =
  'w-[200px] max-w-[200px] min-w-[144px] flex-auto'
// Cap intrinsic child widths too, so flex shrink starts from 200px even for very long labels.
export const CONTENT_TAB_CONTAINER_WIDTH_CLASSES =
  'w-max max-w-[200px] min-w-[144px] flex-initial [&>*]:max-w-[200px]'

export const TAB_LABEL_WIDTH_CLASSES = 'tab-label min-w-0 flex-1 truncate'
