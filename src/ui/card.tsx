
import React from 'react'
export function Card({children}:{children:React.ReactNode}){return <div className="card">{children}</div>}
export function CardHeader({children, className}:{children:React.ReactNode,className?:string}){return <div className={"card-header "+(className||"")}>{children}</div>}
export function CardContent({children, className}:{children:React.ReactNode,className?:string}){return <div className={"card-content "+(className||"")}>{children}</div>}
export function CardTitle({children, className}:{children:React.ReactNode,className?:string}){return <h3 className={"card-title "+(className||"")}>{children}</h3>}
