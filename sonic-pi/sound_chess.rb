# Sound Chess SHOW
# Odpalenie (pusty bufor):
#   run_file "C:/Users/mateu/Sound Chess/sonic-pi/sound_chess.rb"

use_osc_logging false
use_debug false
use_cue_logging false

# NIE używaj set_sched_ahead_time! 0 — w tej wersji Sonic Pi to crashuje (.val for nil).
# use_real_time w pętlach OSC wystarczy do niskiej latencji.

define :piece_synth do |piece|
  case piece
  when 1 then :pluck
  when 2 then :blade
  when 3 then :hollow
  when 4 then :fm
  when 5 then :prophet
  when 6 then :piano
  else :beep
  end
end

define :piece_amp do |piece|
  case piece
  when 1 then 0.78
  when 2 then 0.82
  when 3 then 0.8
  when 4 then 0.88
  when 5 then 0.92
  when 6 then 0.95
  else 0.7
  end
end

define :safe_play do |blk|
  begin
    blk.call
  rescue Exception => e
    puts "Sound Chess audio error: #{e}"
  end
end

define :play_move do |piece, from_midi, to_midi, color|
  synth_name = piece_synth(piece)
  base_amp = piece_amp(piece)
  pan = (color == 0 ? -0.3 : 0.3)
  mid = (from_midi + to_midi) * 0.5

  synth synth_name, note: from_midi, amp: base_amp * 0.6, attack: 0, release: 0.25, pan: pan
  synth synth_name, note: to_midi, amp: base_amp * 0.85, attack: 0, release: 0.45, pan: pan

  in_thread do
    use_real_time
    sleep 0.04
    synth :hollow, note: to_midi + 12, amp: base_amp * 0.18, release: 0.8, pan: -pan * 0.35
    sleep 0.03
    synth synth_name, note: mid, amp: base_amp * 0.25, release: 0.35, pan: pan * 0.4
  end
end

define :play_capture do |piece, from_midi, to_midi, color, captured|
  pan = (color == 0 ? -0.22 : 0.22)
  attacker = piece_synth(piece)
  fallen = piece_synth(captured)

  sample :elec_blip, amp: 0.55, rate: 1.3
  sample :drum_snare_hard, amp: 0.5, rate: 1.25
  synth attacker, note: to_midi, amp: piece_amp(piece), attack: 0, release: 0.3, pan: pan

  in_thread do
    use_real_time
    sample :drum_tom_lo_hard, amp: 0.28, rate: 1.3
    synth fallen, note: to_midi - 5, amp: 0.48, release: 0.22, pan: -pan
    sleep 0.05
    synth fallen, note: to_midi - 8, amp: 0.32, release: 0.4, pan: -pan
    sleep 0.06
    synth fallen, note: to_midi - 12, amp: 0.24, release: 0.65, pan: -pan
    synth :prophet, note: to_midi + 12, amp: 0.18, cutoff: 100, release: 0.7, pan: pan
  end
end

define :play_castle do |side, color|
  root = (color == 0 ? :c4 : :c3)
  notes = (side == 1 ? [root, root + 4, root + 7, root + 12] : [root, root + 3, root + 7, root + 10])
  pan = (color == 0 ? -0.3 : 0.3)
  synth :piano, note: notes[0], amp: 0.75, attack: 0, release: 0.45, pan: pan
  in_thread do
    use_real_time
    idx = 1
    while idx < notes.length
      sleep 0.08
      synth :piano, note: notes[idx], amp: 0.65, release: 0.7, pan: pan
      idx = idx + 1
    end
  end
end

define :play_promote do |piece, color, midi|
  synth :prophet, note: midi, amp: 0.85, attack: 0, release: 0.4, cutoff: 110
  in_thread do
    use_real_time
    sleep 0.05
    synth piece_synth(piece), note: midi + 7, amp: 0.55, release: 0.6
    sleep 0.06
    synth :hollow, note: midi + 12, amp: 0.38, release: 0.9
  end
end

define :play_check do |color|
  synth :dsaw, note: :a4, amp: 0.52, attack: 0, release: 0.2, cutoff: 105
  in_thread do
    use_real_time
    sleep 0.06
    synth :dsaw, note: :e5, amp: 0.55, release: 0.25, cutoff: 110
    sleep 0.06
    synth :prophet, note: :a5, amp: 0.35, release: 0.5, cutoff: 105
  end
end

define :play_mate do |color|
  synth :prophet, note: :a2, amp: 0.85, attack: 0, release: 0.7, cutoff: 100
  in_thread do
    use_real_time
    sleep 0.1
    synth :prophet, note: :e3, amp: 0.8, release: 1.0
    sleep 0.12
    synth :prophet, note: :a3, amp: 0.9, release: 1.3
    sleep 0.12
    synth :hollow, note: :e4, amp: 0.5, release: 1.6
    sleep 0.12
    synth :piano, note: :a4, amp: 0.55, release: 1.8
  end
end

define :play_start do
  synth :prophet, note: :e3, amp: 0.5, attack: 0, release: 0.5, cutoff: 100
  in_thread do
    use_real_time
    sleep 0.08
    synth :hollow, note: :b3, amp: 0.4, release: 1.0
    sleep 0.08
    synth :piano, note: :e4, amp: 0.55, release: 1.3
  end
end

live_loop :show_ambient do
  synth :hollow, note: :e2, amp: 0.08, attack: 1.2, release: 3.0, cutoff: 70
  sleep 4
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

live_loop :chess_intensity do
  use_real_time
  sync "/osc*/chess/intensity"
end

puts "Sound Chess SHOW ready — OSC :4560"
