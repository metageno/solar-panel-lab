
import React from 'react'
export function Slider({ value, min=0, max=100, step=1, onValueChange } : {value:number[],min?:number,max?:number,step?:number,onValueChange:(v:number[])=>void}){
  return <input className="slider" type="range" min={min} max={max} step={step} value={value[0]} onChange={(e)=>onValueChange([Number(e.target.value)])} />
}
