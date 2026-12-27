"use client"

import * as React from "react"

export type FieldState = {
  id?: string
  labelId?: string
  describedBy?: string
  invalid?: boolean
  required?: boolean
}

export const FieldContext = React.createContext<FieldState>({})

/** What a control inside <Field> needs to connect itself to the label, hint and error. */
export const useField = () => React.useContext(FieldContext)
