"use strict";
const { createApp, ref } = window.Vue;
createApp({
    setup() {
        const files = ref(['きらきら星.json']);
        const selectedFile = ref('きらきら星.json');
        const isPlaying = ref(false);
        const currentIndex = ref(-1);
        let audioContext = null;
        let oscillators = [];
        let timeoutIds = [];
        // 音名から周波数を計算する関数
        const getFrequency = (note) => {
            // 休符の場合は0を返す
            if (note === "REST" || note === "")
                return 0;
            const notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
            const match = note.match(/^([A-G]#?)(\d)$/);
            if (!match)
                return 0;
            const noteName = match[1];
            const octave = parseInt(match[2], 10);
            // A4 を基準(440Hz)として半音数を計算
            const a4Index = notes.indexOf("A") + 4 * 12;
            const currentNoteIndex = notes.indexOf(noteName) + octave * 12;
            const halfSteps = currentNoteIndex - a4Index;
            return 440 * Math.pow(2, halfSteps / 12);
        };
        const stop = () => {
            // 稼働中のOscillatorを全て停止
            oscillators.forEach(osc => {
                try {
                    osc.stop();
                }
                catch (e) { }
                osc.disconnect();
            });
            oscillators = [];
            // UI更新用のタイマーを全てクリア
            timeoutIds.forEach(id => clearTimeout(id));
            timeoutIds = [];
            isPlaying.value = false;
            currentIndex.value = -1;
        };
        const play = async () => {
            try {
                // fetch APIでデータを取得（ローカルサーバー環境必須）
                const response = await fetch(`../data/${selectedFile.value}`);
                const data = await response.json();
                if (!audioContext) {
                    audioContext = new (window.AudioContext || window.webkitAudioContext)();
                }
                if (audioContext.state === 'suspended') {
                    await audioContext.resume();
                }
                isPlaying.value = true;
                const startTime = audioContext.currentTime;
                data.forEach((item, index) => {
                    const freq = getFrequency(item.note);
                    // 再生インデックス表示を同期させるためのタイマー
                    const timerId = window.setTimeout(() => {
                        currentIndex.value = index;
                        // 最後の音が終わったら自動的に停止処理を呼ぶ
                        if (index === data.length - 1) {
                            window.setTimeout(() => {
                                if (isPlaying.value)
                                    stop();
                            }, item.duration * 1000);
                        }
                    }, item.time * 1000);
                    timeoutIds.push(timerId);
                    // 休符(周波数0)でない場合は発振器をスケジュール
                    if (freq > 0) {
                        const osc = audioContext.createOscillator();
                        const gain = audioContext.createGain();
                        osc.type = 'sine';
                        osc.frequency.value = freq;
                        // 音のプチプチノイズを防ぐ簡易エンベロープ
                        gain.gain.setValueAtTime(0, startTime + item.time);
                        gain.gain.linearRampToValueAtTime(1, startTime + item.time + 0.02);
                        gain.gain.setValueAtTime(1, startTime + item.time + item.duration - 0.02);
                        gain.gain.linearRampToValueAtTime(0, startTime + item.time + item.duration);
                        osc.connect(gain);
                        gain.connect(audioContext.destination);
                        osc.start(startTime + item.time);
                        osc.stop(startTime + item.time + item.duration);
                        oscillators.push(osc);
                    }
                });
            }
            catch (error) {
                console.error("データの読み込みに失敗しました", error);
                alert("JSONの読み込みに失敗しました。ローカルサーバーで実行しているか確認してください。");
                isPlaying.value = false;
            }
        };
        const togglePlay = () => {
            if (isPlaying.value) {
                stop();
            }
            else {
                play();
            }
        };
        return {
            files,
            selectedFile,
            isPlaying,
            currentIndex,
            togglePlay
        };
    }
}).mount('#app');
