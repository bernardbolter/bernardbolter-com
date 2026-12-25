import { formatPhotoYearText } from '@/lib/sourcePhotos/dates'

export type PhotoYear = {
  year: string | null
  yearFrom: number | null
  yearTo: number | null
  precision: string | null
}

export function photoYearFields(photo: {
  approximateDate?: string | null
  approximateDateYear?: number | null
  dateFrom?: number | null
  dateTo?: number | null
  datePrecision?: string | null
}): PhotoYear {
  const year = formatPhotoYearText(photo)
  return {
    year: year || null,
    yearFrom: photo.dateFrom ?? photo.approximateDateYear ?? null,
    yearTo: photo.dateTo ?? photo.dateFrom ?? photo.approximateDateYear ?? null,
    precision: photo.datePrecision ?? null,
  }
}
