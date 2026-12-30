"""The baseline: plain decision trees, no AI model. The agent has to beat this."""
import argparse

import joblib
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

from shadowtwin.compare import compare, sample
from shadowtwin.prober import Recorder
from shadowtwin.runner import ROOT

MODEL = ROOT / "build" / "baseline.joblib"


def features(weight_g, zone, fragile, member, value, day):
    return [weight_g, zone, int(fragile), int(member), value, day]


class Baseline:
    def __init__(self, parcels, answers):
        rows = [features(p.weight_g, p.zone, p.fragile, p.member, p.value, p.day)
                for p in parcels]
        self.status = DecisionTreeClassifier(random_state=0).fit(rows, [a[0] for a in answers])
        self.price = DecisionTreeRegressor(random_state=0).fit(rows, [a[1] for a in answers])

    def __call__(self, **parcel):
        row = [features(**parcel)]
        status = str(self.status.predict(row)[0])
        return status, int(round(self.price.predict(row)[0])) if status == "OK" else 0


def train(program, count: int = 20_000, seed: int = 11) -> Baseline:
    parcels = sample(seed, count)
    return Baseline(parcels, [program(p) for p in parcels])


def main() -> None:
    argparse.ArgumentParser(description=__doc__).parse_args()
    record = Recorder()
    model = train(record)
    MODEL.parent.mkdir(exist_ok=True)
    joblib.dump((model.status, model.price), MODEL)
    report = compare(record, model, sample(999, 5000))
    print(f"baseline matches {report.matched} of {report.total} unseen parcels ({report.rate:.1%})")


def load_saved() -> Baseline:
    model = Baseline.__new__(Baseline)
    model.status, model.price = joblib.load(MODEL)
    return model


if __name__ == "__main__":
    main()
