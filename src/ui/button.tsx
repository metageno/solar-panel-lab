
import React from 'react'
export function Button({children, onClick, variant, className}:{children:React.ReactNode,onClick?:()=>void,variant?:'secondary',className?:string}){
  return <button onClick={onClick} className={"btn "+(variant==='secondary'?'secondary ':'')+(className||'')}>{children}</button>
}
