// Takes a form photo from the camera or the library and prepares it for the upload.
//
// The photo is drawn again as a JPEG of at most 1600 px: that turns HEIC into something the
// server accepts, keeps the file far below the 5 MB limit on a mobile connection, and leaves
// out the metadata of the original, including where it was taken.

import type { ImageBytes } from '@repo/api-client/upload-validation'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'

const MAX_EDGE = 1600
const QUALITY = 0.8

export interface FormPhoto {
  uri: string
  image: ImageBytes
}

export type PhotoSource = 'camera' | 'library'

export type PhotoResult =
  | { status: 'ready'; photo: FormPhoto }
  | { status: 'cancelled' }
  /** `canAsk` is false when only the phone's settings can change the answer. */
  | { status: 'denied'; canAsk: boolean }

function decodeBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

async function prepare(asset: ImagePicker.ImagePickerAsset): Promise<FormPhoto> {
  const context = ImageManipulator.manipulate(asset.uri)
  if (Math.max(asset.width, asset.height) > MAX_EDGE) {
    context.resize(asset.width > asset.height ? { width: MAX_EDGE } : { height: MAX_EDGE })
  }
  const rendered = await context.renderAsync()
  const saved = await rendered.saveAsync({
    base64: true,
    compress: QUALITY,
    format: SaveFormat.JPEG,
  })
  if (!saved.base64) throw new Error('Fotoğraf okunamadı.')
  return { uri: saved.uri, image: { bytes: decodeBase64(saved.base64), mimeType: 'image/jpeg' } }
}

async function toResult(result: ImagePicker.ImagePickerResult): Promise<PhotoResult> {
  const asset = result.assets?.[0]
  if (result.canceled || !asset) return { status: 'cancelled' }
  return { status: 'ready', photo: await prepare(asset) }
}

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], exif: false }

export async function takeFormPhoto(source: PhotoSource): Promise<PhotoResult> {
  if (source === 'library') {
    // The system picker hands over only the chosen photo, so no permission is needed.
    return toResult(await ImagePicker.launchImageLibraryAsync(OPTIONS))
  }
  const permission = await ImagePicker.requestCameraPermissionsAsync()
  if (!permission.granted) return { status: 'denied', canAsk: permission.canAskAgain }
  return toResult(await ImagePicker.launchCameraAsync(OPTIONS))
}

/** Android may close the app while the camera is open; the photo is then handed over here. */
export async function recoverFormPhoto(): Promise<PhotoResult> {
  const result = await ImagePicker.getPendingResultAsync()
  if (!result || !('assets' in result)) return { status: 'cancelled' }
  return toResult(result)
}
