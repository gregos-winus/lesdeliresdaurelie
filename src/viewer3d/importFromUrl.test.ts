import { describe, expect, it } from 'vitest'
import { detectExtension, directDownloadUrl, downloadPlan, fileNameFrom, viewerSite } from './importFromUrl'

const bytes = (s: string) => new TextEncoder().encode(s)

describe('plans depuis un lien', () => {
  it('transforme les liens de partage en liens directs', () => {
    expect(directDownloadUrl('https://www.dropbox.com/scl/fi/abc/maison.ifc?rlkey=xyz&dl=0')).toEqual({
      url: 'https://dl.dropboxusercontent.com/scl/fi/abc/maison.ifc?rlkey=xyz',
      provider: 'Dropbox',
    })
    expect(directDownloadUrl('https://drive.google.com/file/d/1AbC/view?usp=sharing')).toEqual({
      url: 'https://drive.google.com/uc?export=download&id=1AbC',
      provider: 'Google Drive',
    })
    expect(directDownloadUrl('https://github.com/moi/projet/blob/main/plans/maison.glb').url).toBe(
      'https://raw.githubusercontent.com/moi/projet/main/plans/maison.glb',
    )
    expect(directDownloadUrl('https://exemple.fr/maison.ifc').url).toBe('https://exemple.fr/maison.ifc')
  })

  it('reconnaît les visites 3D en ligne', () => {
    expect(viewerSite('https://my.matterport.com/show/?m=abc')).toBe('Matterport')
    expect(viewerSite('https://sketchfab.com/3d-models/maison-123')).toBe('Sketchfab')
    expect(viewerSite('https://exemple.fr/maison.ifc')).toBeUndefined()
  })

  it('trouve le nom du fichier', () => {
    expect(fileNameFrom('https://x.fr/a/Plan%20RDC.pdf')).toBe('Plan RDC.pdf')
    expect(fileNameFrom('https://x.fr/dl?id=1', 'attachment; filename="maison v2.ifc"')).toBe('maison v2.ifc')
    expect(fileNameFrom('https://x.fr/dl', "attachment; filename*=UTF-8''fa%C3%A7ade.pdf")).toBe('façade.pdf')
  })

  it('reconnaît le type de fichier', () => {
    expect(detectExtension('maison.IFC', null, bytes(''))).toBe('ifc')
    expect(detectExtension('uc', null, bytes('ISO-10303-21;\nHEADER;'))).toBe('ifc')
    expect(detectExtension(undefined, null, bytes('glTF\u0002\u0000'))).toBe('glb')
    expect(detectExtension(undefined, null, bytes('%PDF-1.7'))).toBe('pdf')
    expect(detectExtension(undefined, null, bytes('# Blender\nv 0 0 0\n'))).toBe('obj')
    expect(detectExtension(undefined, 'text/html', bytes('<!doctype html>'))).toBeUndefined()
  })

  it('télécharge un plan', async () => {
    const fake = (async () =>
      new Response('ISO-10303-21;\nHEADER;', {
        headers: { 'content-disposition': 'attachment; filename="maison.ifc"' },
      })) as typeof fetch
    const file = await downloadPlan('https://exemple.fr/dl?id=1', fake)
    expect(file.name).toBe('maison.ifc')
    expect(file.size).toBe(21)
  })

  it('explique pourquoi un téléchargement échoue', async () => {
    const blocked = (async () => {
      throw new TypeError('Failed to fetch')
    }) as typeof fetch
    await expect(downloadPlan('https://exemple.fr/a.ifc', blocked)).rejects.toMatchObject({ problem: 'blocked' })
    const page = (async () =>
      new Response('<!doctype html><html>', { headers: { 'content-type': 'text/html' } })) as typeof fetch
    await expect(downloadPlan('https://exemple.fr/visite', page)).rejects.toMatchObject({ problem: 'not-a-plan' })
    const missing = (async () => new Response('', { status: 404 })) as typeof fetch
    await expect(downloadPlan('https://exemple.fr/a.ifc', missing)).rejects.toMatchObject({ problem: 'http' })
  })
})
