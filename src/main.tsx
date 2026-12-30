import ReactDOM from 'react-dom/client'
import App from './App'
import Admin from './Admin'
import './styles.css'
import './vip.css'

const isAdminRoute = window.location.pathname.replace(/\/+$/, '') === '/admin'
ReactDOM.createRoot(document.getElementById('root')!).render(isAdminRoute ? <Admin /> : <App />)
