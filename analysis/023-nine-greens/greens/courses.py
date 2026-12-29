"""The courses: public 18-hole courses, where to find each on OpenStreetMap, and which holes are theirs.

`area` is the element that outlines the course; a hole belongs when its tee or its green lies inside.
`keep` narrows that by tag when two courses share an outline. All sell tee times to the public.
`out` says why a course failed the putt rules; the build skips it. Pinehurst No. 2, Pebble Beach, TPC Sawgrass,
Erin Hills and Bandon Dunes have no 1 m survey. Rustic Canyon and Kiawah have holes missing from the map.
"""

COURSES = {
    "bethpage-black": dict(name="Bethpage Black", at=(40.7445, -73.4530), size=(0.021, 0.015), keep=("golf:course:name", r"^Black$")),
    "bethpage-red": dict(name="Bethpage Red", at=(40.750, -73.457), keep=("golf:course:name", r"^Red$"), out="the survey did not answer"),
    "chambers-bay": dict(name="Chambers Bay", at=(47.203, -122.573), out="18 has no 40 ft line under 4.5%"),
    "cog-hill-4": dict(name="Cog Hill No. 4", at=(41.684, -87.954), keep=("ref", r"No\.4$"), par={18: 4}),  # the map gives no par for 18; the scorecard on golfpass.com says 4
    "george-wright": dict(name="George Wright", at=(42.262, -71.127), out="13 and 16 have no spot flat enough for a hole"),
    "harbour-town": dict(name="Harbour Town", at=(32.135, -80.808), drop=("golf:course:name", r"."), out="greens rebuilt in 2025, after the survey"),
    "harding-park": dict(name="TPC Harding Park", at=(37.7235, -122.494), area="way/16753068", drop=("name", r"^Fleming")),
    "memorial-park": dict(name="Memorial Park", at=(29.765, -95.433), keep=("golf:course:name", r"^Memorial Park$")),
    "presidio": dict(name="Presidio", at=(37.790, -122.464), out="3, 4, 5, 6 and 11 have no fair putt for The Major"),
    "quarry": dict(name="The Quarry", at=(29.490, -98.475), size=(0.0155, 0.018), area="way/79107604"),
    "rancho-park": dict(name="Rancho Park", at=(34.044, -118.414), area="Rancho Park Golf Course", out="11 and 16 have no fair putt"),
    "torrey-pines-north": dict(name="Torrey Pines North", at=(32.905, -117.247), area="way/35679009"),
    "torrey-pines-south": dict(name="Torrey Pines South", at=(32.899, -117.249), area="relation/21909524"),
    "tpc-scottsdale": dict(name="TPC Scottsdale Stadium", at=(33.641, -111.911), area="way/78388948"),
    "whistling-irish": dict(name="The Irish, Whistling Straits", at=(43.848, -87.733), size=(0.0155, 0.0185), keep=("golf:course:name", r"^Irish$"), out="fair putts, but the file passes 150 KB"),
    "whistling-straits": dict(name="Whistling Straits", at=(43.848, -87.733), size=(0.0155, 0.0185), keep=("golf:course:name", r"^Straits$"), close="1205149"),  # Lake Michigan runs off the download
}

# The order of the calendar: courses near each other sit far apart.
TURN = ("bethpage-black", "torrey-pines-south", "harding-park", "memorial-park", "whistling-straits",
        "tpc-scottsdale", "torrey-pines-north", "cog-hill-4", "quarry")
