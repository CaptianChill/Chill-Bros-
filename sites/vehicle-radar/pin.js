// BookedUp owner sign-in, shared by /owner, /onboarding and /audit.
// "Keep me signed in on this computer" saves the PIN in this browser so desktop shortcuts open straight in.
(function () {
  var SAVED = 'bu_owner_pin';
  try { var s = localStorage.getItem(SAVED); if (s && !sessionStorage.getItem('vr_pin')) sessionStorage.setItem('vr_pin', s); } catch (e) {}
  window.BU_PIN = {
    remember: function (pin) { try { localStorage.setItem(SAVED, pin); } catch (e) {} },
    forget: function () { try { localStorage.removeItem(SAVED); sessionStorage.removeItem('vr_pin'); } catch (e) {} },
  };
})();
