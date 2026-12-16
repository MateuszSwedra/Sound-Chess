# Sound Chess SHOW
# run_file "C:/Users/mateu/Sound Chess/sonic-pi/sound_chess.rb"
#
# Background: original neo-classical piano bed (Yiruma / "river" mood)
# until /chess/spectacle (Call Me Maybe). Not a copy of any commercial track.
# Do NOT use set_sched_ahead_time! 0

use_osc_logging false
use_debug false
use_cue_logging false

# 1 = play bed, 0 = silence (spectacle / Call Me Maybe)
set :bg_music, 0
# :a :a2 :d :e :fs :b — current left-hand arpeggio colour
set :river_lh, :a

# Piece identity stays piano-family so moves sit inside the river bed.
# 1 pawn · 2 knight · 3 bishop · 4 rook · 5 queen · 6 king
define :piece_amp do |piece|
  case piece
  when 1 then 0.28
  when 2 then 0.32
  when 3 then 0.3
  when 4 then 0.34
  when 5 then 0.38
  when 6 then 0.36
  else 0.28
  end
end

define :piece_release do |piece|
  case piece
  when 1 then 0.55
  when 2 then 0.7
  when 3 then 0.95
  when 4 then 0.8
  when 5 then 1.15
  when 6 then 1.0
  else 0.65
  end
end

# Soft river envelope around a short figure cue
define :with_river_fx do |blk|
  with_fx :reverb, room: 0.78, mix: 0.38 do
    with_fx :lpf, cutoff: 100 do
      blk.call
    end
  end
end

define :safe_play do |blk|
  begin
    blk.call
  rescue Exception => e
    puts "Sound Chess audio error: #{e}"
  end
end

define :bg_on? do
  get[:bg_music] == 1
end

# Quiet RH melody note
define :river_mel do |note, dur, amp = 0.15|
  return false unless bg_on?
  synth :piano, note: note, amp: amp, attack: 0.02, release: dur * 2.4, pan: 0.18
  sleep dur
  true
end

# One bar of flowing LH broken chords (runs in its own thread)
define :river_lh_bar do |pattern, step = 0.38, amp = 0.075|
  pattern.each do |n|
    return unless bg_on?
    synth :piano, note: n, amp: amp, attack: 0.01, release: step * 2.8, pan: -0.28
    sleep step
  end
  true
end

# Soft pad chord under a section
define :river_pad_hit do |notes, amp = 0.03|
  return unless bg_on?
  notes.each do |n|
    synth :hollow, note: n, amp: amp, attack: 1.2, release: 6.0, cutoff: 78, pan: 0
  end
end

define :river_lh_pattern do
  case get[:river_lh]
  when :a2 then [:a2, :e3, :b3, :cs4]
  when :d then [:d2, :a2, :d3, :fs3]
  when :e then [:e2, :b2, :e3, :gs3]
  when :fs then [:fs2, :cs3, :fs3, :a3]
  when :b then [:b1, :fs2, :b2, :d3]
  else [:a2, :e3, :a3, :cs4]
  end
end

# Long original RH form — LH + pad run in separate live_loops
define :play_river_melody do
  step = 0.38
  q = step * 2
  h = step * 4

  with_fx :reverb, room: 0.82, mix: 0.4 do
    with_fx :lpf, cutoff: 102 do
      # Intro — melody rests, LH/pad already flowing
      set :river_lh, :a
      river_pad_hit([:a3, :cs4, :e4], 0.024)
      sleep h * 2
      return unless bg_on?

      # Section A
      set :river_lh, :a
      river_pad_hit([:a2, :e3, :a3], 0.022)
      [
        [:cs5, q], [:e5, q], [:a5, h],
        [:gs5, q], [:fs5, q], [:e5, h],
        [:fs5, q], [:e5, step], [:d5, step], [:cs5, h],
        [:b4, q], [:cs5, q], [:a4, h]
      ].each do |n, d|
        return unless river_mel(n, d, 0.14)
      end

      # Section A′
      set :river_lh, :d
      river_pad_hit([:d3, :fs3, :a3], 0.022)
      [
        [:fs5, q], [:a5, q], [:d6, h],
        [:cs6, q], [:b5, q], [:a5, h]
      ].each do |n, d|
        return unless river_mel(n, d, 0.135)
      end
      set :river_lh, :a
      [
        [:b5, q], [:a5, step], [:gs5, step], [:a5, h],
        [:e5, q], [:fs5, q], [:cs5, h]
      ].each do |n, d|
        return unless river_mel(n, d, 0.135)
      end

      # Section B
      set :river_lh, :e
      river_pad_hit([:e3, :gs3, :b3], 0.022)
      [
        [:gs4, q], [:b4, q], [:e5, h],
        [:ds5, q], [:cs5, q], [:b4, h]
      ].each do |n, d|
        return unless river_mel(n, d, 0.13)
      end
      set :river_lh, :b
      [
        [:cs5, q], [:b4, step], [:a4, step], [:gs4, h],
        [:fs4, q], [:gs4, q], [:e4, h]
      ].each do |n, d|
        return unless river_mel(n, d, 0.13)
      end

      # Bridge
      set :river_lh, :fs
      river_pad_hit([:fs2, :cs3, :a3], 0.022)
      [
        [:a4, h], [:cs5, q], [:e5, q],
        [:fs5, h], [:e5, q], [:d5, q]
      ].each do |n, d|
        return unless river_mel(n, d, 0.125)
      end
      set :river_lh, :d
      [
        [:cs5, h], [:b4, q], [:a4, q],
        [:gs4, h], [:a4, h]
      ].each do |n, d|
        return unless river_mel(n, d, 0.125)
      end

      # Return A
      set :river_lh, :a2
      river_pad_hit([:a2, :e3, :cs4, :e4], 0.026)
      [
        [:cs5, q], [:e5, q], [:a5, h],
        [:b5, q], [:a5, q], [:gs5, h],
        [:a5, q], [:fs5, step], [:e5, step], [:cs5, h],
        [:d5, q], [:e5, q], [:a4, h]
      ].each do |n, d|
        return unless river_mel(n, d, 0.14)
      end

      return unless bg_on?
      synth :piano, note: :cs5, amp: 0.07, attack: 0.06, release: 2.8, pan: 0.2
      synth :piano, note: :e5, amp: 0.055, attack: 0.06, release: 2.8, pan: 0.05
      sleep h
      sleep q
      set :river_lh, :a
    end
  end
end

define :play_move do |piece, from_midi, to_midi, color|
  amp = piece_amp(piece)
  rel = piece_release(piece)
  pan = (color == 0 ? -0.28 : 0.28)

  with_river_fx -> {
    # Soft lift from square → land (same piano voice as the bed)
    synth :piano, note: from_midi, amp: amp * 0.45, attack: 0.01, release: rel * 0.55, pan: pan
    synth :piano, note: to_midi, amp: amp, attack: 0.012, release: rel, pan: pan

    # Piece colour: tiny hollow / octave colour, still river-family
    case piece
    when 2 # knight — quick hollow flicker
      synth :hollow, note: to_midi + 7, amp: amp * 0.22, attack: 0.02, release: rel * 0.9, cutoff: 88, pan: -pan * 0.4
    when 3 # bishop — high glassy ghost
      synth :hollow, note: to_midi + 12, amp: amp * 0.2, attack: 0.04, release: rel * 1.2, cutoff: 92, pan: pan * 0.5
    when 4 # rook — fifth under the landing
      synth :piano, note: to_midi - 7, amp: amp * 0.35, attack: 0.01, release: rel * 0.85, pan: pan * 0.7
    when 5 # queen — soft triad bloom
      synth :piano, note: to_midi + 4, amp: amp * 0.28, attack: 0.02, release: rel * 1.1, pan: pan * 0.55
      synth :hollow, note: to_midi + 7, amp: amp * 0.14, attack: 0.05, release: rel * 1.3, cutoff: 85, pan: -pan * 0.3
    when 6 # king — warm pad touch
      synth :hollow, note: to_midi, amp: amp * 0.18, attack: 0.08, release: rel * 1.4, cutoff: 78, pan: 0
    end
  }
end

define :play_capture do |piece, from_midi, to_midi, color, captured|
  amp = piece_amp(piece) * 1.15
  pan = (color == 0 ? -0.22 : 0.22)
  fallen_rel = piece_release(captured)

  with_river_fx -> {
    # Attacker lands — no drums, just a denser piano hit
    synth :piano, note: to_midi, amp: amp, attack: 0.008, release: 0.7, pan: pan
    synth :piano, note: to_midi + 12, amp: amp * 0.22, attack: 0.01, release: 0.45, pan: pan * 0.6

    in_thread do
      use_real_time
      # Fallen piece dissolves downward in the same voice
      sleep 0.04
      synth :piano, note: to_midi - 5, amp: amp * 0.42, attack: 0.01, release: fallen_rel * 0.5, pan: -pan
      sleep 0.05
      synth :piano, note: to_midi - 8, amp: amp * 0.28, attack: 0.02, release: fallen_rel * 0.7, pan: -pan
      sleep 0.06
      synth :hollow, note: to_midi - 12, amp: amp * 0.16, attack: 0.04, release: fallen_rel * 1.1, cutoff: 80, pan: -pan * 0.5
    end
  }
end

define :play_castle do |side, color|
  root = (color == 0 ? :a3 : :a2)
  notes = (side == 1 ? [root, root + 4, root + 7, root + 12] : [root, root + 3, root + 7, root + 10])
  pan = (color == 0 ? -0.28 : 0.28)

  with_river_fx -> {
    synth :piano, note: notes[0], amp: 0.28, attack: 0.015, release: 0.7, pan: pan
    in_thread do
      use_real_time
      idx = 1
      while idx < notes.length
        sleep 0.09
        synth :piano, note: notes[idx], amp: 0.24, attack: 0.02, release: 0.95, pan: pan
        idx = idx + 1
      end
      synth :hollow, note: notes[notes.length - 1], amp: 0.1, attack: 0.1, release: 1.4, cutoff: 82, pan: 0
    end
  }
end

define :play_promote do |piece, color, midi|
  with_river_fx -> {
    synth :piano, note: midi, amp: 0.32, attack: 0.02, release: 0.9, pan: 0
    in_thread do
      use_real_time
      sleep 0.06
      synth :piano, note: midi + 7, amp: 0.26, attack: 0.02, release: 1.0
      sleep 0.07
      synth :hollow, note: midi + 12, amp: 0.16, attack: 0.08, release: 1.5, cutoff: 88
      synth :piano, note: midi + 4, amp: 0.14, attack: 0.04, release: 1.3
    end
  }
end

define :play_check do |color|
  pan = (color == 0 ? -0.2 : 0.2)
  with_river_fx -> {
    synth :piano, note: :a4, amp: 0.3, attack: 0.01, release: 0.45, pan: pan
    in_thread do
      use_real_time
      sleep 0.07
      synth :piano, note: :e5, amp: 0.28, attack: 0.01, release: 0.55, pan: pan
      sleep 0.07
      synth :hollow, note: :a5, amp: 0.16, attack: 0.05, release: 1.0, cutoff: 90, pan: 0
    end
  }
end

define :play_mate do |color|
  with_river_fx -> {
    synth :piano, note: :a2, amp: 0.34, attack: 0.02, release: 1.2, pan: 0
    synth :hollow, note: :a2, amp: 0.12, attack: 0.15, release: 2.0, cutoff: 72
    in_thread do
      use_real_time
      sleep 0.12
      synth :piano, note: :e3, amp: 0.3, attack: 0.02, release: 1.3
      sleep 0.14
      synth :piano, note: :a3, amp: 0.32, attack: 0.02, release: 1.5
      sleep 0.14
      synth :hollow, note: :e4, amp: 0.18, attack: 0.1, release: 2.0, cutoff: 80
      sleep 0.14
      synth :piano, note: :a4, amp: 0.26, attack: 0.04, release: 2.2
      synth :piano, note: :cs5, amp: 0.14, attack: 0.05, release: 2.0
    end
  }
end

define :play_start do
  with_river_fx -> {
    synth :piano, note: :a4, amp: 0.18, attack: 0.02, release: 1.4
    synth :hollow, note: :a3, amp: 0.06, attack: 0.25, release: 2.2, cutoff: 75
  }
  set :bg_music, 1
end

# Continuous left-hand arpeggios (second "hand")
live_loop :river_left_hand do
  if bg_on?
    with_fx :reverb, room: 0.75, mix: 0.35 do
      river_lh_bar(river_lh_pattern, 0.38, 0.068)
    end
  else
    sleep 0.5
  end
end

# Right-hand long melody form
live_loop :river_right_hand do
  if bg_on?
    play_river_melody
  else
    sleep 0.5
  end
end

# Soft pad bed under everything
live_loop :river_atmosphere do
  if bg_on?
    with_fx :reverb, room: 0.92, mix: 0.6 do
      synth :prophet, note: :a2, amp: 0.015, attack: 2.8, release: 8.0, cutoff: 58
      synth :hollow, note: :e3, amp: 0.012, attack: 3.0, release: 8.0, cutoff: 68
      synth :hollow, note: :cs4, amp: 0.008, attack: 3.2, release: 7.5, cutoff: 72
    end
    sleep 7
  else
    sleep 1
  end
end

live_loop :chess_start do
  use_real_time
  sync "/osc*/chess/start"
  safe_play -> { play_start }
end

# Call Me Maybe phase — mute river bed immediately
live_loop :chess_spectacle do
  use_real_time
  sync "/osc*/chess/spectacle"
  set :bg_music, 0
  puts "River bed stopped — spectacle"
end

# End of party — bring the river piano bed back
live_loop :chess_river do
  use_real_time
  sync "/osc*/chess/river"
  set :river_lh, :a
  set :bg_music, 1
  puts "River bed resumed — finale"
end

live_loop :chess_move do
  use_real_time
  args = sync "/osc*/chess/move"
  safe_play -> { play_move args[0], args[1], args[2], args[3] }
end

live_loop :chess_capture do
  use_real_time
  args = sync "/osc*/chess/capture"
  safe_play -> { play_capture args[0], args[1], args[2], args[3], args[4] }
end

live_loop :chess_castle do
  use_real_time
  args = sync "/osc*/chess/castle"
  safe_play -> { play_castle args[0], args[1] }
end

live_loop :chess_promote do
  use_real_time
  args = sync "/osc*/chess/promote"
  safe_play -> { play_promote args[0], args[1], args[2] }
end

live_loop :chess_check do
  use_real_time
  args = sync "/osc*/chess/check"
  safe_play -> { play_check args[0] }
end

live_loop :chess_mate do
  use_real_time
  args = sync "/osc*/chess/mate"
  safe_play -> { play_mate args[0] }
end

live_loop :chess_intensity do
  use_real_time
  sync "/osc*/chess/intensity"
end

puts "Sound Chess SHOW ready — river piano bed until spectacle · OSC :4560"
