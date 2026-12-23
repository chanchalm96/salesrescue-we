`bd-places.json` (districts, upazilas/thanas, unions, post offices) is built from
[nuhil/bangladesh-geocode](https://github.com/nuhil/bangladesh-geocode) (MIT), whose data comes from
the Bangladesh Bureau of Statistics geocodes via UN OCHA COD-AB (CC BY-IGO) and the GeoNames
postal code list (CC BY 4.0). Format: districts `[en, bn]`, upazilas `[en, bn, districtIndex]`,
unions `[en, bn, upazilaIndex]`, posts `[name, postcode, upazilaIndex]`.

`villages` (`[name, banglaName, nearestUnionIndex]`, ~48,000 villages and small places) comes from the
[GeoNames](https://www.geonames.org/) Bangladesh dump (`BD.zip`, feature class P), licensed
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Diacritics were removed and each place was
tied to the nearest union centre (within ~13 km). `city-areas.ts` (Dhaka/Chattogram metropolitan thanas
and well-known areas) was written by hand.
