import { mount } from 'svelte'
import App from './App.svelte'
import './app.css'
import UpdatePrompt from './ui/UpdatePrompt.svelte'

mount(App, { target: document.getElementById('app')! })
// Kept apart from App so that component tests need no service worker.
mount(UpdatePrompt, { target: document.getElementById('update')! })
