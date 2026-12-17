'use client'

import { useRef, useEffect, useState } from 'react'
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  Group,
  Heading,
  I18nProvider,
  Input,
  ListBox,
  ListBoxItem,
  NumberField,
  Popover,
  Select,
  SelectValue,
} from 'react-aria-components'
import { parseDate, parseDateTime } from '@internationalized/date'
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Minus,
  Plus,
  X,
} from 'lucide-react'

type Option = string | { value: string; label: string }
type ControlProps = {
  label: string
  id?: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}

export function Choice({
  label,
  id,
  value,
  options,
  onChange,
  required,
}: ControlProps & { options: Option[] }) {
  return (
    <Select
      aria-label={label}
      className="sx-choice"
      selectedKey={'v:' + value}
      isRequired={required}
      onSelectionChange={(key) => {
        if (key !== null) onChange(String(key).slice(2))
      }}
    >
      <Button id={id} className="sx-trigger">
        <SelectValue />
        <ChevronDown size={15} />
      </Button>
      <Popover className="sx-popover sx-menu" offset={5}>
        <ListBox
          className="sx-list"
          autoFocus
          ref={(list) => {
            if (!list) return
            requestAnimationFrame(() => {
              if (
                list.isConnected &&
                document.activeElement === document.body
              ) {
                list
                  .querySelector<HTMLElement>('[role="option"][tabindex="0"]')
                  ?.focus({ preventScroll: true })
              }
            })
          }}
        >
          {options.map((option) => {
            const item =
              typeof option === 'string'
                ? { value: option, label: option }
                : option
            return (
              <ListBoxItem
                key={item.value}
                id={'v:' + item.value}
                textValue={item.label}
                className="sx-option"
              >
                {({ isSelected }) => (
                  <>
                    <span>{item.label}</span>
                    {isSelected && <Check size={15} />}
                  </>
                )}
              </ListBoxItem>
            )
          })}
        </ListBox>
      </Popover>
    </Select>
  )
}

export function DateControl({
  label,
  value,
  onChange,
  required,
  withTime,
}: ControlProps & { withTime: boolean }) {
  return (
    <I18nProvider locale="zh-CN">
      <DatePicker
        aria-label={label}
        className="sx-date"
        granularity={withTime ? 'minute' : 'day'}
        hourCycle={24}
        isRequired={required}
        value={
          value ? (withTime ? parseDateTime(value) : parseDate(value)) : null
        }
        onChange={(date) =>
          onChange(date ? date.toString().slice(0, withTime ? 16 : 10) : '')
        }
      >
        <Group className="sx-date-line">
          <DateInput className="sx-segments">
            {(segment) => (
              <DateSegment className="sx-segment" segment={segment} />
            )}
          </DateInput>
          {!required && value && (
            <Button
              slot={null}
              className="sx-icon"
              aria-label={'清除' + label}
              onPress={() => onChange('')}
            >
              <X size={14} />
            </Button>
          )}
          <Button className="sx-icon" aria-label={'选择' + label}>
            <CalendarDays size={17} />
          </Button>
        </Group>
        <Popover className="sx-popover sx-calendar-pop" offset={6}>
          <Dialog aria-label={label} className="sx-calendar-dialog">
            <Calendar aria-label={label} className="sx-calendar">
              <header>
                <Button slot="previous" className="sx-icon" aria-label="上个月">
                  <ChevronLeft size={17} />
                </Button>
                <Heading />
                <Button slot="next" className="sx-icon" aria-label="下个月">
                  <ChevronRight size={17} />
                </Button>
              </header>
              <CalendarGrid className="sx-calendar-grid">
                <CalendarGridHeader>
                  {(day) => <CalendarHeaderCell>{day}</CalendarHeaderCell>}
                </CalendarGridHeader>
                <CalendarGridBody>
                  {(date) => <CalendarCell date={date} className="sx-day" />}
                </CalendarGridBody>
              </CalendarGrid>
            </Calendar>
          </Dialog>
        </Popover>
      </DatePicker>
    </I18nProvider>
  )
}

export function Stepper({
  label,
  value,
  onChange,
  required,
  min,
  max,
}: ControlProps & { min?: number; max?: number }) {
  return (
    <NumberField
      aria-label={label}
      value={value === '' ? NaN : Number(value)}
      isRequired={required}
      minValue={min}
      maxValue={max}
      step={1}
      formatOptions={{ useGrouping: false }}
      onChange={(n) => onChange(Number.isNaN(n) ? '' : String(n))}
    >
      <Group className="sx-number">
        <Button
          slot="decrement"
          className="sx-icon"
          aria-label={'减少' + label}
        >
          <Minus size={15} />
        </Button>
        <Input className="sx-number-input" />
        <Button
          slot="increment"
          className="sx-icon"
          aria-label={'增加' + label}
        >
          <Plus size={15} />
        </Button>
      </Group>
    </NumberField>
  )
}

export function ArtworkInput({
  label,
  id,
  value,
  onChange,
  required,
  onError,
}: ControlProps & { onError: (msg: string) => void }) {
  const reader = useRef<FileReader | null>(null)
  const [dimensions, setDimensions] = useState('')
  const [filename, setFilename] = useState('')
  useEffect(() => () => reader.current?.abort(), [])
  return (
    <div className="sx-upload">
      {value ? (
        <img alt="素材预览" src={value} onLoad={({ currentTarget }) => {
          const { naturalWidth: width, naturalHeight: height } = currentTarget
          if (!width || !height) return
          let a = width, b = height
          while (b) [a, b] = [b, a % b]
          setDimensions(`${width} × ${height} 像素 · 宽高比 ${width / a}:${height / a}`)
        }} />
      ) : (
        <span className="sx-upload-icon">
          <ImagePlus size={21} />
        </span>
      )}
      <div>
        <strong>{value ? '更换图片' : '选择图片'}</strong>
        <small>{filename || 'PNG、JPEG 或 WebP · 上限 680 KB'}</small>
        {value && dimensions && <small>{dimensions}</small>}
      </div>
      <input
        id={id}
        aria-label={label}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        required={required && !value}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (!file) return
          reader.current?.abort()
          if (
            file.size > 680 * 1024 ||
            !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
          ) {
            onError('请选择 680 KB 以内的 PNG、JPEG 或 WebP 图片')
            e.target.value = ''
            return
          }
          const next = new FileReader()
          reader.current = next
          next.onload = () => {
            onChange(String(next.result))
            if (next.result !== value) setDimensions('')
            setFilename(file.name)
            onError('')
          }
          next.onerror = () => onError('图片读取失败，请重新选择')
          next.readAsDataURL(file)
        }}
      />
    </div>
  )
}
