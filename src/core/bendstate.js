// Whether the rig's shaders know how to bend (bend.js holds their text, precompile.js makes them). By itself, so that whoever asks does not bring that text in before explode.js has put in its own.
export const bend = {
  armed: false,      // somebody has driven off: all of them do from now on
  text: false,       // lightzones.js writes the text into the shaders it is asked for
  ahead: 0,          // made ahead of time; nothing is drawn with these yet, so a resting picture need not wake up for them (still.js, adapt.js)
};
