/** True when the signed-in user listed this space (hosts can't book their own space). */
export const isOwnSpot = (spot, user) => !!user?.id && !!spot?.hostUserId && spot.hostUserId === user.id

export const OWN_SPACE_TEXT = 'You listed this space, so you can’t book it yourself.'
