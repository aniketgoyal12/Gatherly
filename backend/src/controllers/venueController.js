import Venue from '../models/Venue.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

// Built-in city centroid fallback when explicit GPS coordinates are not provided
const CITY_COORDINATES = {
  'new delhi': [77.2090, 28.6139],
  delhi: [77.2090, 28.6139],
  noida: [77.3910, 28.5355],
  gurugram: [77.0266, 28.4595],
  gurgaon: [77.0266, 28.4595],
  mumbai: [72.8777, 19.0760],
  bengaluru: [77.5946, 12.9716],
  bangalore: [77.5946, 12.9716],
  hyderabad: [78.4867, 17.3850],
  pune: [73.8567, 18.5204],
  chennai: [80.2707, 13.0827],
  kolkata: [88.3639, 22.5726],
  jaipur: [75.7873, 26.9124],
  chandigarh: [76.7794, 30.7333],
};

function resolveCityAndCoordinates({ city, address, lat, lng, coordinates }) {
  let resolvedCity = (city || '').trim();
  const normalizedAddress = (address || '').toLowerCase();

  if (!resolvedCity) {
    for (const cityKey of Object.keys(CITY_COORDINATES)) {
      if (normalizedAddress.includes(cityKey)) {
        resolvedCity = cityKey.replace(/\b\w/g, (c) => c.toUpperCase());
        break;
      }
    }
  }

  let geoPoint;
  const parsedLng = Number(lng);
  const parsedLat = Number(lat);

  if (
    coordinates &&
    Array.isArray(coordinates.coordinates) &&
    coordinates.coordinates.length === 2
  ) {
    geoPoint = {
      type: 'Point',
      coordinates: [Number(coordinates.coordinates[0]), Number(coordinates.coordinates[1])],
    };
  } else if (
    lat !== undefined &&
    lng !== undefined &&
    lat !== '' &&
    lng !== '' &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng)
  ) {
    geoPoint = {
      type: 'Point',
      coordinates: [parsedLng, parsedLat],
    };
  } else if (resolvedCity && CITY_COORDINATES[resolvedCity.toLowerCase()]) {
    geoPoint = {
      type: 'Point',
      coordinates: CITY_COORDINATES[resolvedCity.toLowerCase()],
    };
  }

  return { resolvedCity, geoPoint };
}

export const getVenues = asyncHandler(async (req, res) => {
  const venues = await Venue.find().sort({ name: 1 });
  return res.status(200).json(new ApiResponse(200, { venues }, 'Venues fetched successfully'));
});

export const getVenueById = asyncHandler(async (req, res) => {
  const venue = await Venue.findById(req.params.id);
  if (!venue) {
    throw new ApiError(404, 'Venue not found');
  }
  return res.status(200).json(new ApiResponse(200, { venue }, 'Venue details fetched'));
});

export const createVenue = asyncHandler(async (req, res) => {
  const { name, address, city, lat, lng, latitude, longitude, coordinates, capacity, facilities } = req.body;

  const { resolvedCity, geoPoint } = resolveCityAndCoordinates({
    city,
    address,
    lat: lat ?? latitude,
    lng: lng ?? longitude,
    coordinates,
  });

  const venuePayload = {
    name,
    address,
    city: resolvedCity,
    capacity,
    facilities: facilities || [],
  };

  if (geoPoint) {
    venuePayload.coordinates = geoPoint;
  }

  const venue = await Venue.create(venuePayload);
  return res.status(201).json(new ApiResponse(201, { venue }, 'Venue created successfully'));
});

export default {
  getVenues,
  getVenueById,
  createVenue,
};
