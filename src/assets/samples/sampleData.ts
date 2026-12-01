// Synthetic records matching the EXIF embedded in sample_01.jpg … sample_10.jpg (R3, R15.6)
import type { SampleRecord } from '../../types';

export const SAMPLE_METADATA: SampleRecord[] = [
  { fileName: 'sample_01.jpg', latitude: 41.8826, longitude: -87.6226, timestamp: '2024-03-04T09:12:00', make: 'Canon', model: 'EOS R6', bearing: 45 },
  { fileName: 'sample_02.jpg', latitude: 41.8832, longitude: -87.6219, timestamp: '2024-03-05T12:40:00', make: 'Canon', model: 'EOS R6', bearing: 90 },
  { fileName: 'sample_03.jpg', latitude: 41.8821, longitude: -87.6231, timestamp: '2024-03-06T15:05:00', make: 'Canon', model: 'EOS R6', bearing: 180 },
  { fileName: 'sample_04.jpg', latitude: 41.8829, longitude: -87.6224, timestamp: '2024-03-07T08:30:00', make: 'Canon', model: 'EOS R6', bearing: 270 },
  { fileName: 'sample_05.jpg', latitude: 40.7003, longitude: -73.9967, timestamp: '2024-03-04T21:15:00', make: 'Apple', model: 'iPhone 14 Pro', bearing: 10 },
  { fileName: 'sample_06.jpg', latitude: 40.701, longitude: -73.9959, timestamp: '2024-03-05T22:02:00', make: 'Apple', model: 'iPhone 14 Pro', bearing: 120 },
  { fileName: 'sample_07.jpg', latitude: 40.6998, longitude: -73.9972, timestamp: '2024-03-09T20:45:00', make: 'Apple', model: 'iPhone 14 Pro', bearing: 215 },
  { fileName: 'sample_08.jpg', latitude: 40.7007, longitude: -73.9964, timestamp: '2024-03-10T06:50:00', make: 'Apple', model: 'iPhone 14 Pro', bearing: 300 },
  { fileName: 'sample_09.jpg', latitude: 37.7694, longitude: -122.4862, timestamp: '2024-03-16T13:20:00', make: 'Sony', model: 'ILCE-7M4', bearing: 75 },
  { fileName: 'sample_10.jpg', latitude: 35.6717, longitude: 139.6949, timestamp: '2024-04-02T16:10:00', make: 'Fujifilm', model: 'X-T5', bearing: 330 },
];

export const DEMO_INFERENCE =
  'Inference: you may spend a large part of your weekday hours near this location.';
