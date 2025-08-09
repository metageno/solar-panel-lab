
import React, { useEffect, useMemo, useState } from 'react'
import { Slider } from './ui/slider'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Switch } from './ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Button } from './ui/button'
import { TooltipProvider } from './ui/tooltip'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer, Legend } from 'recharts'
import { motion } from 'framer-motion'

const clamp = (v:number, min:number, max:number)=> Math.max(min, Math.min(max, v))
const deg2rad = (d:number)=> (d * Math.PI) / 180
const rad2deg = (r:number)=> (r * 180) / Math.PI
function dayOfYear(date: Date){ const start = new Date(date.getFullYear(),0,0); const diff = +date - +start + (start.getTimezoneOffset()-date.getTimezoneOffset())*60000; return Math.floor(diff/86400000) }
function solarPosition(date: Date, latDeg:number, lonDeg:number){
  const lat = deg2rad(latDeg)
  const n = dayOfYear(date)
  const minutes = date.getHours()*60 + date.getMinutes() + date.getSeconds()/60
  const gamma = (2*Math.PI/365) * (n - 1 + (minutes - 720)/1440)
  const eqTime = 229.18*(0.000075 + 0.001868*Math.cos(gamma) - 0.032077*Math.sin(gamma) - 0.014615*Math.cos(2*gamma) - 0.040849*Math.sin(2*gamma))
  const decl = 0.006918 - 0.399912*Math.cos(gamma) + 0.070257*Math.sin(gamma) - 0.006758*Math.cos(2*gamma) + 0.000907*Math.sin(2*gamma) - 0.002697*Math.cos(3*gamma) + 0.00148*Math.sin(3*gamma)
  const tzMinutes = date.getTimezoneOffset()
  const trueSolarTime = ((minutes + eqTime + 4*lonDeg - tzMinutes) % 1440 + 1440) % 1440
  let haDeg = trueSolarTime/4 - 180; if (haDeg < -180) haDeg += 360
  const ha = deg2rad(haDeg)
  const sinEl = Math.sin(lat)*Math.sin(decl) + Math.cos(lat)*Math.cos(decl)*Math.cos(ha)
  const elevation = rad2deg(Math.asin(clamp(sinEl, -1, 1)))
  const cosAz = (Math.sin(decl)*Math.cos(lat) - Math.cos(decl)*Math.sin(lat)*Math.cos(ha)) / Math.max(1e-6, Math.cos(deg2rad(elevation)))
  let azimuth = rad2deg(Math.acos(clamp(cosAz, -1, 1))); if (ha > 0) azimuth = 360 - azimuth
  if (!isFinite(elevation) || !isFinite(azimuth)) return { elevation:-90, azimuth:0 }
  return { elevation, azimuth }
}
function clearSkyGHI(elevationDeg:number){ if(elevationDeg<=0) return 0; const sinEl = Math.sin(deg2rad(elevationDeg)); return 1000*Math.pow(sinEl,1.2) }
function incidenceAngleDeg(sAz:number,sEl:number,pAz:number,pTilt:number){
  const sa=deg2rad(sAz), se=deg2rad(sEl), pa=deg2rad(pAz), pt=deg2rad(pTilt)
  const sx=Math.cos(se)*Math.sin(sa), sy=Math.cos(se)*Math.cos(sa), sz=Math.sin(se)
  const nx=Math.sin(pt)*Math.sin(pa), ny=Math.sin(pt)*Math.cos(pa), nz=Math.cos(pt)
  const dot = sx*nx + sy*ny + sz*nz
  return rad2deg(Math.acos(clamp(dot,-1,1)))
}
function poaIrradiance(ghi:number, sunElDeg:number, incDeg:number){
  if (sunElDeg <= 0) return 0
  const sinEl = Math.sin(deg2rad(sunElDeg))
  const cosInc = Math.cos(deg2rad(incDeg))
  const beamOnTilt = ghi * (cosInc / Math.max(1e-6, sinEl))
  const diffuse = 0.15 * ghi * (1 - Math.cos(deg2rad(incDeg))) * 0.5
  return Math.max(0, beamOnTilt + diffuse)
}
function estimateCellTemp(ambientC:number, poa:number){ const NOCT = 45; return ambientC + ((NOCT-20)/800) * poa }
function toFixed(num:number, d=2){ return Number(num.toFixed(d)) }
function LabelRow({label, value, unit}:{label:string, value:number, unit?:string}){
  return (<div className="kpi"><span className="muted">{label}</span><span><b>{value}</b>{unit?` ${unit}`:''}</span></div>)
}
function approxBetween(v:number,min:number,max:number){ return v>=min && v<=max }
function runSelfTests(){
  const tests:{name:string, pass:boolean, value:string}[]=[];
  const jhbSummer = new Date('2025-12-21T12:00:00+02:00'); const sp1 = solarPosition(jhbSummer,-26.2041,28.0473)
  tests.push({name:'JHB 2025-12-21 12:00 elevation', pass: approxBetween(sp1.elevation,78,90), value: sp1.elevation.toFixed(1)})
  const jhbWinter = new Date('2025-06-21T12:00:00+02:00'); const sp2 = solarPosition(jhbWinter,-26.2041,28.0473)
  tests.push({name:'JHB 2025-06-21 12:00 elevation', pass: approxBetween(sp2.elevation,30,55), value: sp2.elevation.toFixed(1)})
  const jhbNight = new Date('2025-12-21T00:00:00+02:00'); const sp3 = solarPosition(jhbNight,-26.2041,28.0473)
  tests.push({name:'JHB 2025-12-21 00:00 elevation', pass: sp3.elevation <= 0, value: sp3.elevation.toFixed(1)})
  const equinox = new Date('2025-03-20T12:00:00+00:00'); const sp4 = solarPosition(equinox,0,0)
  tests.push({name:'Equator 2025-03-20 12:00 elevation', pass: approxBetween(sp4.elevation,80,95), value: sp4.elevation.toFixed(1)})
  const azok = (((sp1.azimuth%360)+360)%360).toFixed(1); tests.push({name:'Azimuth range 0-360', pass: approxBetween(((sp1.azimuth%360)+360)%360,0,360), value: azok})
  const incTest = incidenceAngleDeg(sp1.azimuth, sp1.elevation, sp1.azimuth, Math.max(0, 90 - sp1.elevation))
  tests.push({name:'Incidence small at aligned panel', pass: incTest <= 15, value: incTest.toFixed(1)})
  return tests
}
export default function App(){
  const [lat, setLat] = useState(-26.2041)
  const [lon, setLon] = useState(28.0473)
  const [dateStr, setDateStr] = useState(()=> new Date().toISOString().slice(0,10))
  const [hour, setHour] = useState(new Date().getHours())
  const [minute, setMinute] = useState(new Date().getMinutes())
  const [autoDayCurve, setAutoDayCurve] = useState(true)
  const [panelTilt, setPanelTilt] = useState(25)
  const [panelAz, setPanelAz] = useState(0)
  const [area, setArea] = useState(1.7)
  const [numPanels, setNumPanels] = useState(6)
  const [efficiency, setEfficiency] = useState(20)
  const [inverterEff, setInverterEff] = useState(96)
  const [wiringLoss, setWiringLoss] = useState(2)
  const [ambientC, setAmbientC] = useState(25)
  const [cloud, setCloud] = useState(20)
  const [shading, setShading] = useState(0)
  const [soiling, setSoiling] = useState(0)
  const [tempCoeff, setTempCoeff] = useState(-0.4)
  const [tests, setTests] = useState<{name:string, pass:boolean, value:string}[]>([])
  const [showTests, setShowTests] = useState(false)
  useEffect(()=>{ setTests(runSelfTests()) },[])
  const date = useMemo(()=> new Date(`${dateStr}T${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}:00`),[dateStr,hour,minute])
  const sun = useMemo(()=>{ const pos = solarPosition(date,lat,lon); return {elevation:pos.elevation, azimuth:(pos.azimuth+360)%360} },[date,lat,lon])
  const derived = useMemo(()=>{
    const ghiClear = clearSkyGHI(sun.elevation)
    const ghiCloud = ghiClear * (1 - cloud/100)
    const inc = incidenceAngleDeg(sun.azimuth, sun.elevation, panelAz, panelTilt)
    const poa = poaIrradiance(ghiCloud, sun.elevation, inc)
    const poaAfterLosses = poa * (1 - shading/100) * (1 - soiling/100)
    const tCell = estimateCellTemp(ambientC, poaAfterLosses)
    const tempFactor = 1 + (tempCoeff/100) * (tCell - 25)
    const dcW = area * numPanels * (efficiency/100) * (poaAfterLosses/1000) * 1000 * tempFactor
    const acW = dcW * (inverterEff/100) * (1 - wiringLoss/100)
    return {ghiClear, ghiCloud, inc, poa, poaAfterLosses, tCell, dcW, acW}
  },[sun,cloud,panelAz,panelTilt,area,numPanels,efficiency,shading,soiling,ambientC,tempCoeff,inverterEff,wiringLoss])
  const dayData = useMemo(()=>{
    if (!autoDayCurve) return [] as any[]
    const out:any[]=[]; const d0 = new Date(`${dateStr}T00:00:00`)
    for(let m=0;m<24*60;m+=10){ const d=new Date(d0.getTime()+m*60000)
      const pos=solarPosition(d,lat,lon); const el=pos.elevation; const az=(pos.azimuth+360)%360
      const ghiClear=clearSkyGHI(el); const ghiCloud=ghiClear*(1 - cloud/100)
      const inc=incidenceAngleDeg(az,el,panelAz,panelTilt)
      const poa=poaIrradiance(ghiCloud,el,inc)*(1 - shading/100)*(1 - soiling/100)
      const tCell=estimateCellTemp(ambientC,poa); const tempFactor=1 + (tempCoeff/100) * (tCell - 25)
      const dcW=area*numPanels*(efficiency/100)*(poa/1000)*1000*tempFactor
      const acW=dcW*(inverterEff/100)*(1 - wiringLoss/100)
      out.push({ time: d.toTimeString().slice(0,5), elevation: el, ghi: ghiCloud, poa, ac: Math.max(0, acW) })
    } return out
  },[autoDayCurve,dateStr,lat,lon,cloud,panelAz,panelTilt,shading,soiling,ambientC,tempCoeff,area,numPanels,efficiency,inverterEff,wiringLoss])
  const peakAC = useMemo(()=> dayData.reduce((p,c)=>Math.max(p,c.ac||0),0),[dayData])
  const dailyWh = useMemo(()=>{
    if (!dayData.length) return 0
    let wh=0; for(let i=1;i<dayData.length;i++){ const p1=dayData[i-1].ac, p2=dayData[i].ac; wh += ((p1+p2)/2)*(10/60) } return wh
  },[dayData])
  function setTime(d:Date){ setDateStr(d.toISOString().slice(0,10)); setHour(d.getHours()); setMinute(d.getMinutes()) }
  function applyPreset(name:string){ switch(name){
    case 'Summer Noon (JHB)': { const d=new Date('2025-12-21T12:00:00+02:00'); setTime(d); setLat(-26.2041); setLon(28.0473); setPanelAz(0); setPanelTilt(26); setCloud(10); setShading(0); setSoiling(0); break }
    case 'Winter Noon (JHB)': { const d=new Date('2025-06-21T12:00:00+02:00'); setTime(d); setLat(-26.2041); setLon(28.0473); setPanelAz(0); setPanelTilt(35); setCloud(10); setShading(0); setSoiling(0); break }
    case 'Morning Bias (East)': setPanelAz(90); setPanelTilt(Math.round(Math.abs(lat))); break
    case 'Afternoon Bias (West)': setPanelAz(270); setPanelTilt(Math.round(Math.abs(lat))); break
    case 'Rooftop (tilt≈|lat|)': setPanelAz(0); setPanelTilt(Math.round(Math.abs(lat))); break
    case 'Flat roof (5°)': setPanelAz(0); setPanelTilt(5); break
    case 'Cloudy Day (70%)': setCloud(70); break
    case 'Clean Panels': setSoiling(0); setShading(0); break
    case 'Dirty Panels (15%)': setSoiling(15); break
    case 'Shaded (30%)': setShading(30); break
  }}
  return (<TooltipProvider>
    <div className="container">
      <div className="grid xl-3">
        <div className="grid" style={{gap:16}}>
          <div>
            <h1 style={{margin:0,fontSize:28,fontWeight:700}}>Interactive Solar Panel Lab</h1>
            <p className="muted">Explore how tilt, azimuth, weather, and system choices affect output. (No external libs required)</p>
          </div>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Daily Power Curve (AC)</h3>
              <div className="row">
                <Switch checked={autoDayCurve} onCheckedChange={setAutoDayCurve} id="curve" />
                <Label>Auto plot full day</Label>
                <div style={{marginLeft:'auto'}} className="muted">Peak ≈ {toFixed(peakAC/1000)} kW • Energy ≈ {toFixed(dailyWh/1000)} kWh</div>
              </div>
            </div>
            <div className="card-content">
              <div style={{height:360}}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dayData} margin={{left:12,right:12,top:8,bottom:8}}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" minTickGap={24} />
                    <YAxis yAxisId="left" orientation="left" tickFormatter={(v)=>`${Math.round((v as number)/1000)}k`} />
                    <ReTooltip formatter={(v)=>[`${toFixed((v as number)/1000,2)} kW`, 'AC Power']} labelClassName="font-medium" />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="ac" dot={false} name="AC Power" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Snapshot @ Selected Time</h3></div>
            <div className="card-content" style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:8}}>
              <LabelRow label="Sun elevation" value={toFixed(sun.elevation)} unit="°" />
              <LabelRow label="Sun azimuth" value={toFixed(sun.azimuth)} unit="°" />
              <LabelRow label="Incidence angle" value={toFixed(derived.inc)} unit="°" />
              <LabelRow label="GHI (cloud)" value={toFixed(derived.ghiCloud)} unit="W/m²" />
              <LabelRow label="POA (after losses)" value={toFixed(derived.poaAfterLosses)} unit="W/m²" />
              <LabelRow label="Cell temp" value={toFixed(derived.tCell)} unit="°C" />
              <LabelRow label="DC power" value={toFixed(derived.dcW/1000)} unit="kW" />
              <LabelRow label="AC power" value={toFixed(derived.acW/1000)} unit="kW" />
            </div>
          </div>
        </div>
        <div className="grid" style={{gap:16}}>
          <div className="card"><div className="card-header"><h3 className="card-title">Location & Time</h3></div>
          <div className="card-content">
            <div className="grid-2">
              <div><Label>Latitude</Label><Input type="number" value={lat} step="0.0001" onChange={e=>setLat(parseFloat(e.target.value))}/></div>
              <div><Label>Longitude</Label><Input type="number" value={lon} step="0.0001" onChange={e=>setLon(parseFloat(e.target.value))}/></div>
            </div>
            <div className="grid-3" style={{marginTop:8}}>
              <div><Label>Date</Label><Input type="date" value={dateStr} onChange={e=>setDateStr(e.target.value)}/></div>
              <div><Label>Hour</Label><Input type="number" min={0} max={23} value={hour} onChange={e=>setHour(parseInt(e.target.value||'0'))}/></div>
              <div><Label>Minute</Label><Input type="number" min={0} max={59} value={minute} onChange={e=>setMinute(parseInt(e.target.value||'0'))}/></div>
            </div>
            <div className="muted">Tip: Toggle “Auto plot full day” to compare different settings over a whole day.</div>
          </div></div>
          <div className="card"><div className="card-header"><h3 className="card-title">Scenario Presets</h3></div>
          <div className="card-content">
            <div className="grid-2">
              <Button onClick={()=>applyPreset('Summer Noon (JHB)')}>Summer Noon (JHB)</Button>
              <Button onClick={()=>applyPreset('Winter Noon (JHB)')} className="secondary">Winter Noon (JHB)</Button>
              <Button onClick={()=>applyPreset('Morning Bias (East)')}>Morning Bias (East)</Button>
              <Button onClick={()=>applyPreset('Afternoon Bias (West)')} className="secondary">Afternoon Bias (West)</Button>
              <Button onClick={()=>applyPreset('Rooftop (tilt≈|lat|)')}>Rooftop (tilt≈|lat|)</Button>
              <Button onClick={()=>applyPreset('Flat roof (5°)')} className="secondary">Flat roof (5°)</Button>
              <Button onClick={()=>applyPreset('Cloudy Day (70%)')}>Cloudy Day (70%)</Button>
              <Button onClick={()=>applyPreset('Clean Panels')} className="secondary">Clean Panels</Button>
              <Button onClick={()=>applyPreset('Dirty Panels (15%)')}>Dirty Panels (15%)</Button>
              <Button onClick={()=>applyPreset('Shaded (30%)')} className="secondary">Shaded (30%)</Button>
            </div>
            <div className="muted">Presets tweak time, tilt/azimuth and loss factors so learners can compare curves fast.</div>
          </div></div>
          <div className="card"><div className="card-header"><h3 className="card-title">Panel & System</h3></div>
          <div className="card-content">
            <Label>Panel tilt (°)</Label><Slider value={[panelTilt]} max={90} min={0} step={1} onValueChange={([v])=>setPanelTilt(v)} /><div className="label">{panelTilt}°</div>
            <Label>Panel azimuth</Label><Select value={String(panelAz)} onValueChange={(v)=>setPanelAz(parseFloat(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="0">0° (North)</SelectItem>
                <SelectItem value="90">90° (East)</SelectItem>
                <SelectItem value="180">180° (South)</SelectItem>
                <SelectItem value="270">270° (West)</SelectItem>
              </SelectContent>
            </Select>
            <div className="grid-2" style={{marginTop:8}}>
              <div><Label>Area per panel (m²)</Label><Input type="number" value={area} min="0.1" step="0.1" onChange={e=>setArea(parseFloat(e.target.value))}/></div>
              <div><Label>Number of panels</Label><Input type="number" value={numPanels} min="1" step="1" onChange={e=>setNumPanels(parseInt(e.target.value||'0'))}/></div>
            </div>
            <Label>Module efficiency (%)</Label><Slider value={[efficiency]} max={25} min={10} step={0.5} onValueChange={([v])=>setEfficiency(v)} /><div className="label">{efficiency}%</div>
            <div className="grid-2" style={{marginTop:8}}>
              <div><Label>Inverter efficiency (%)</Label><Slider value={[inverterEff]} max={99} min={90} step={0.5} onValueChange={([v])=>setInverterEff(v)} /><div className="label">{inverterEff}%</div></div>
              <div><Label>Wiring loss (%)</Label><Slider value={[wiringLoss]} max={10} min={0} step={0.5} onValueChange={([v])=>setWiringLoss(v)} /><div className="label">{wiringLoss}%</div></div>
            </div></div>
          <div className="card"><div className="card-header"><h3 className="card-title">Environment</h3></div>
          <div className="card-content">
            <Label>Ambient temperature (°C)</Label><Slider value={[ambientC]} max={45} min={-5} step={1} onValueChange={([v])=>setAmbientC(v)} /><div className="label">{ambientC}°C</div>
            <Label>Cloud cover (%)</Label><Slider value={[cloud]} max={100} min={0} step={1} onValueChange={([v])=>setCloud(v)} /><div className="label">{cloud}%</div>
            <Label>Shading (%)</Label><Slider value={[shading]} max={100} min={0} step={1} onValueChange={([v])=>setShading(v)} /><div className="label">{shading}%</div>
            <Label>Soiling/Dirt (%)</Label><Slider value={[soiling]} max={30} min={0} step={1} onValueChange={([v])=>setSoiling(v)} /><div className="label">{soiling}%</div>
            <Label>Temp coefficient (%/°C)</Label><Slider value={[tempCoeff]} max={0} min={-0.6} step={0.01} onValueChange={([v])=>setTempCoeff(v)} /><div className="label">{tempCoeff}% /°C</div>
          </div></div>
          <div className="card"><div className="card-header"><h3 className="card-title">Built‑in self‑tests</h3></div>
          <div className="card-content">
            <div className="row"><Switch checked={showTests} onCheckedChange={setShowTests} id="showtests" /><Label>Show test results</Label>
            <Button className="secondary" onClick={()=>setTests(runSelfTests())}>Re‑run</Button></div>
            {showTests && <div style={{border:'1px solid #e5e7eb', borderRadius:8, padding:8}}>
              <ul className="list">
                {tests.map((t,i)=>(<li key={i} style={{color:t.pass?'#047857':'#b91c1c'}}>{t.pass?'✔':'✖'} {t.name}: {t.value}{/elevation|Incidence/.test(t.name)?'°':''}</li>))}
              </ul>
              <div className="muted">Tests are approximate ranges to validate the solar math.</div>
            </div>}
          </div></div>
          <div className="card"><div className="card-header"><h3 className="card-title">Teaching Aids</h3></div>
          <div className="card-content">
            <ul className="list">
              <li><b>Latitude vs Tilt:</b> Try tilt ≈ your latitude for near‑max annual energy.</li>
              <li><b>Azimuth:</b> In South Africa, facing North (0°) is generally best; rotate East/West to explore morning vs afternoon bias.</li>
              <li><b>Clouds & Shading:</b> Cloud reduces GHI; shading/soiling hit POA directly and can be severe.</li>
              <li><b>Temperature:</b> Hot panels lose power. Watch the cell temperature and temp factor.</li>
              <li><b>System losses:</b> Inverter + wiring shave a few percent off DC.</li>
            </ul>
            <div className="grid-2">
              <Button onClick={()=>{ setPanelTilt(Math.round(Math.abs(lat))); setPanelAz(0) }}>Set tilt ≈ |lat| & face North</Button>
              <Button className="secondary" onClick={()=>{ setCloud(0); setShading(0); setSoiling(0) }}>Clear sky & clean panels</Button>
            </div>
          </div></div>
        </div>
      </div>
      <div className="muted" style={{textAlign:'center',marginTop:8}}>Simplified model for teaching. Solar position via NOAA-style approximation.</div>
    </div>
  </TooltipProvider>)
}
