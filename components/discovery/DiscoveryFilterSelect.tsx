"use client"

import Select from "../Select"

type DiscoveryFilterSelectProps = {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}

export default function DiscoveryFilterSelect({ label, value, options, onChange }: DiscoveryFilterSelectProps) {
  return (
    <Select
      label={label}
      options={options}
      value={value}
      onChange={onChange}
      className="space-y-2"
    />
  )
}