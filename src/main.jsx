import {directionalNavigation} from './services/remote';
import Kids from './components/Kids';
import {readStorage} from './services/storage';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

window.addEventListener('keydown',directionalNavigation);
window.addEventListener('storage',e=>{if(e.key==='kidsLock')location.reload()});
const lock=readStorage('kidsLock',null);
createRoot(document.getElementById('root')).render(
  <StrictMode>
    {lock?<Kids lock={lock}/>:<App />}
  </StrictMode>,
)
