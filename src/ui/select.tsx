
import React from 'react'
export function Select({value, onValueChange, children}:{value:string,onValueChange:(v:string)=>void,children:React.ReactNode}){
  return <select value={value} onChange={e=>onValueChange(e.target.value)} className="input">{children}</select>
}
export function SelectContent({children}:{children:React.ReactNode}){return <>{children}</>}
export function SelectItem({value, children}:{value:string, children:React.ReactNode}){return <option value={value}>{children}</option>}
export function SelectTrigger({children}:{children:React.ReactNode}){return <>{children}</>}
export function SelectValue(){return null}
