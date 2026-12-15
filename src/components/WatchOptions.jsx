import { useEffect, useState } from 'react';
import { api } from '../services/api';
import {readStorage, writeStorage} from '../services/storage';

export default function WatchOptions({mediaType, id, apiKey}) {
  const [region,choose]=useState(()=>readStorage('watchRegion','IN'));
  const [regions,set]=useState(null);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    let active=true;
    api.explore(mediaType+'/'+id+'/watch/providers',{},apiKey)
      .then(data=>{if(active)set(data.results||{})})
      .catch(()=>{if(active)fail(true)});
    return ()=>{active=false};
  },[mediaType,id,apiKey]);
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  const options=regions?.[region];
  const kinds={flatrate:'Subscription',free:'Free',ads:'With ads',rent:'Rent',buy:'Buy'};
  const rows=Object.entries(kinds).filter(([key])=>options?.[key]?.length);
  return <section>
    <h3>Where to watch</h3>
    <div className="tools">
      <select aria-label="Viewing region" value={region} onChange={e=>{
        choose(e.target.value); writeStorage('watchRegion',e.target.value)
      }}>
        {[...new Set([region,'IN','US',...Object.keys(regions||{})])].sort((a,b)=>names.of(a).localeCompare(names.of(b))).map(code=>
          <option key={code} value={code}>{names.of(code)}</option>)}
      </select>
    </div>
    {failed?<p>Availability lookup failed.</p>:!regions?<p>Checking availability…</p>:!rows.length?<p>No listings for this region.</p>:
      rows.map(([key,label])=><p key={key}><strong>{label}</strong> · {options[key].map(x=>x.provider_name).join(', ')}</p>)}
    <a href={'https://www.themoviedb.org/'+mediaType+'/'+id+'/watch?locale='+encodeURIComponent(region)} target="_blank" rel="noopener noreferrer">
      See viewing links for {names.of(region)} ↗
    </a>
    <small>Availability from JustWatch via TMDB. Access may require payment.</small>
  </section>;
}
