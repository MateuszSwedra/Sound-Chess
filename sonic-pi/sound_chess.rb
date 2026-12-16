# Sound Chess SHOW — "Where the River Ends" mood
# Soft chillstep / cinematic pads. No harsh buzz (no blade/dsaw/fm growl).
# run_file "C:/Users/mateu/Sound Chess/sonic-pi/sound_chess.rb"

use_osc_logging false
use_debug false
use_cue_logging false

set :tension, 0

# Warm, soft voices only
define :piece_synth do |piece|
  case piece
  when 1 then :piano      # pawn
  when 2 then :pluck      # knight — soft, short
  when 3 then :hollow     # bishop — airy pad tone
  when 4 then :piano      # rook — weight via lower note
  when 5 then :prophet    # queen — wide soft pad
  when 6 then :piano      # king
  else :piano
  end
end

define :piece_amp do |piece|
  case piece
  when 1 then 0.85
  when 2 then 0.8
  when 3 then 0.75
  when 4 then 0.9
  when 5 then 0.8
  when 6 then 0.95
  else 0.8
  end
end

define :piece_interval do |piece|
  case piece
  when 1 then 0
  when 2 then 7
  when 3 then 4
  when 4 then -12
  when 5 then 7
  when 6 then 5
  else 0
  end
end

define :safe_play do |blk|
  begin
    blk.call
  rescue Exception => e
    puts "Sound Chess audio error: #{e}"
  end
end

# Soft move — piano/hollow/prophet only, gentle envelopes, warm cutoff
define :play_move do |piece, from_midi, to_midi, color|
  pan = (color == 0 ? -0.2 : 0.2)
  amp = piece_amp(piece)
  iv = piece_interval(piece)

  with_fx :reverb, room: 0.75, mix: 0.4 do
    case piece
    when 1
      synth :piano, note: from_midi, amp: amp * 0.45, release: 0.35, pan: pan
      synth :piano, note: to_midi, amp: amp * 0.75, release: 0.7, pan: pan
    when 2
      synth :pluck, note: from_midi, amp: amp * 0.4, release: 0.2, pan: pan, coef: 0.3
      sleep 0.04
      synth :pluck, note: to_midi, amp: amp * 0.7, release: 0.35, pan: pan, coef: 0.25
      synth :piano, note: to_midi + iv, amp: amp * 0.25, release: 0.5, pan: -pan * 0.3
    when 3
      synth :hollow, note: from_midi, amp: amp * 0.4, attack: 0.04, release: 0.55, pan: pan, cutoff: 88
      synth :hollow, note: to_midi, amp: amp * 0.7, attack: 0.03, release: 0.9, pan: pan, cutoff: 85
      synth :hollow, note: to_midi + iv, amp: amp * 0.28, attack: 0.05, release: 1.0, pan: -pan * 0.35, cutoff: 82
    when 4
      synth :piano, note: from_midi - 12, amp: amp * 0.4, release: 0.4, pan: pan
      synth :piano, note: to_midi - 12, amp: amp * 0.8, release: 0.85, pan: pan
      synth :hollow, note: to_midi, amp: amp * 0.25, attack: 0.05, release: 1.0, pan: pan, cutoff: 80
    when 5
      synth :prophet, note: from_midi, amp: amp * 0.35, attack: 0.05, release: 0.5, pan: pan, cutoff: 78
      synth :prophet, note: to_midi, amp: amp * 0.65, attack: 0.04, sustain: 0.1, release: 0.95, pan: pan, cutoff: 82
      synth :piano, note: to_midi + iv, amp: amp * 0.3, release: 0.8, pan: -pan * 0.25
    else
      synth :piano, note: from_midi, amp: amp * 0.5, release: 0.4, pan: pan
      synth :piano, note: to_midi, amp: amp * 0.85, release: 0.9, pan: pan
      synth :hollow, note: to_midi + iv, amp: amp * 0.22, attack: 0.06, release: 1.1, pan: -pan * 0.3, cutoff: 80
    end
  end
end

define :play_capture do |piece, from_midi, to_midi, color, captured|
  pan = (color == 0 ? -0.18 : 0.18)
  amp = piece_amp(piece)
  b = to_midi

  with_fx :reverb, room: 0.8, mix: 0.45 do
    # Soft low thump + piano strike (no snare/blip buzz)
    sample :bd_pure, amp: 0.35, rate: 0.85
    synth :piano, note: b, amp: amp * 0.9, attack: 0, release: 0.55, pan: pan
    synth :hollow, note: b + piece_interval(piece), amp: amp * 0.35, attack: 0.03, release: 0.8, pan: pan, cutoff: 85

    in_thread do
      use_real_time
      sleep 0.05
      synth :piano, note: b - 5, amp: 0.45, release: 0.4, pan: -pan
      sleep 0.08
      synth :hollow, note: b - 9, amp: 0.32, attack: 0.05, release: 0.9, pan: -pan, cutoff: 75
      sleep 0.1
      synth :prophet, note: b - 12, amp: 0.22, attack: 0.08, release: 1.2, pan: 0, cutoff: 70
    end
  end
end

define :play_castle do |side, color|
  root = (color == 0 ? :e3 : :e2)
  notes = (side == 1 ? [root, root + 4, root + 7, root + 12] : [root, root + 3, root + 7, root + 10])
  pan = (color == 0 ? -0.22 : 0.22)
  with_fx :reverb, room: 0.8, mix: 0.45 do
    synth :piano, note: notes[0], amp: 0.7, release: 0.6, pan: pan
    in_thread do
      use_real_time
      idx = 1
      while idx < notes.length
        sleep 0.11
        synth :piano, note: notes[idx], amp: 0.55, release: 0.9, pan: pan
        idx = idx + 1
      end
    end
  end
end

define :play_promote do |piece, color, midi|
  with_fx :reverb, room: 0.85, mix: 0.5 do
    synth :prophet, note: midi, amp: 0.55, attack: 0.06, release: 1.0, cutoff: 85
    in_thread do
      use_real_time
      sleep 0.1
      synth :piano, note: midi + 7, amp: 0.5, release: 1.0
      sleep 0.12
      synth :hollow, note: midi + 12, amp: 0.3, attack: 0.08, release: 1.4, cutoff: 88
    end
  end
end

define :play_check do |color|
  with_fx :reverb, room: 0.8, mix: 0.45 do
    synth :piano, note: :a4, amp: 0.55, release: 0.4
    in_thread do
      use_real_time
      sleep 0.1
      synth :hollow, note: :e5, amp: 0.4, attack: 0.04, release: 0.7, cutoff: 90
      sleep 0.12
      synth :prophet, note: :a3, amp: 0.3, attack: 0.08, release: 1.0, cutoff: 78
    end
  end
end

define :play_mate do |color|
  with_fx :reverb, room: 0.9, mix: 0.55 do
    synth :piano, note: :a3, amp: 0.7, release: 1.0
    in_thread do
      use_real_time
      sleep 0.15
      synth :hollow, note: :e4, amp: 0.45, attack: 0.1, release: 1.5, cutoff: 85
      sleep 0.18
      synth :prophet, note: :a4, amp: 0.4, attack: 0.12, release: 2.0, cutoff: 82
      sleep 0.2
      synth :piano, note: :e5, amp: 0.35, release: 2.2
    end
  end
end

define :play_start do
  set :tension, 0
  with_fx :reverb, room: 0.9, mix: 0.55 do
    synth :hollow, note: :e3, amp: 0.28, attack: 0.2, release: 2.0, cutoff: 82
    in_thread do
      use_real_time
      sleep 0.2
      synth :prophet, note: :b3, amp: 0.2, attack: 0.25, release: 2.4, cutoff: 80
      sleep 0.25
      synth :piano, note: :e4, amp: 0.3, release: 2.0
    end
  end
end

# River / chillstep bed — lush, quiet, emotional minor pads
live_loop :river_pad do
  t = get[:tension]
  t = 0 if t == nil
  amp = 0.055 + t * 0.008

  # Em-ish floating progression
  chord_root = (t >= 7 ? :a2 : (t >= 4 ? :b2 : :e3))

  with_fx :reverb, room: 0.95, mix: 0.65 do
    with_fx :lpf, cutoff: 78 do
      synth :hollow, note: chord_root, amp: amp, attack: 2.0, release: 5.5, cutoff: 78
      synth :prophet, note: chord_root + 7, amp: amp * 0.4, attack: 2.4, release: 5.5, cutoff: 72
      synth :hollow, note: chord_root + 3, amp: amp * 0.28, attack: 2.6, release: 5.2, cutoff: 75
      if t >= 5
        synth :prophet, note: chord_root - 5, amp: amp * 0.22, attack: 2.8, release: 5.5, cutoff: 68
      end
    end
  end
  sleep 5
end

# Soft distant piano — like melody fragments over the pad
live_loop :river_keys do
  t = get[:tension]
  t = 0 if t == nil
  phrase = (t >= 6 ? [:e4, :g4, :b4, :a4, :g4] : [:e4, :b3, :g4, :a4])
  with_fx :reverb, room: 0.9, mix: 0.6 do
    with_fx :lpf, cutoff: 95 do
      synth :piano, note: phrase.choose, amp: 0.045 + t * 0.004, release: 2.2
    end
  end
  sleep [3.5, 4.5, 5.5, 6.5].choose
end

# Very soft sub pulse — felt more than heard (chillstep body)
live_loop :river_sub do
  t = get[:tension]
  t = 0 if t == nil
  with_fx :lpf, cutoff: 55 do
    synth :hollow, note: :e1, amp: 0.04 + t * 0.005, attack: 1.5, release: 3.5, cutoff: 50
  end
  sleep (t >= 7 ? 4 : 6)
end

live_loop :chess_intensity do
  use_real_time
  args = sync "/osc*/chess/intensity"
  level = args[0]
  level = 0 if level == nil
  set :tension, level
end

live_loop :chess_start do
  use_real_time
  sync "/osc*/chess/start"
  safe_play -> { play_start }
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

puts "Sound Chess SHOW ready — river / chillstep OSC :4560"
