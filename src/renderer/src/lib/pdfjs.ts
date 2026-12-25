// The app runs in the web engine of whatever macOS it is on. pdf.js's main build needs a brand-new one, and
// anywhere else it keeps the whole window from loading. This build brings along most of what older ones lack.
import './older'
import { GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from './pdfworker?worker&url'

GlobalWorkerOptions.workerSrc = workerUrl

export * from 'pdfjs-dist/legacy/build/pdf.mjs'
