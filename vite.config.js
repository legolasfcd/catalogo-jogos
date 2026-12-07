import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Meu Catálogo de Jogos',
        short_name: 'Meus Jogos',
        description: 'Catálogo pessoal de jogos com IGDB e Wikidata',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        icons: [
          {
            src: 'https://cdn-icons-png.flaticon.com/512/686/686589.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ]
})